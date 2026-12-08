import { API } from "../../api";
import { AvatarType, defaultPantAssetIds, defaultShirtAssetIds, minimumDeltaEBodyColorDifference } from "../../avatar/constant";
import { Outfit, type BodyColor3s, type BodyColors } from "../../avatar/outfit";
import { FLAGS } from "../../misc/flags";
import { log, warn } from "../../misc/logger";
import { hexToColor3, hexToRgb } from "../../misc/misc";
import { delta_CIEDE2000 } from "../color-similarity";
import { AccessoryType, AllAnimations, AllBodyParts, AnimationPropToName, animNamesR15, animNamesR6, AssetTypeToAccessoryType, AssetTypeToMakeupType, BodyPart, BodyPartEnumToNames, DataType, HumanoidRigType, MeshType, NeverLayeredAccessoryTypes, type AnimationProp } from "../constant";
import { CFrame, Color3, hasSameVal, hasSameValFloat, Instance, isSameColor, isSameVector3, Property, RBX, Vector3 } from "../rbx";
import { replaceBodyPart, ScaleAccessory, ScaleCharacter, type RigData } from "../scale";
import { AccessoryDescriptionWrapper } from "./AccessoryDescription";
import { AnimatorWrapper } from "./Animator";
import { BodyPartDescriptionWrapper } from "./BodyPartDescription";
import { InstanceWrapper } from "./InstanceWrapper";
import { MakeupDescriptionWrapper } from "./MakeupDescription";

type ClothingDiffType = "Shirt" | "Pants" | "GraphicTShirt"
type HumanoidDescriptionDiff = "scale" | "bodyColor" | "animation" | "bodyPart" | "clothing" | "face" | "accessory" | "makeup" | "gear" | "staticFacialAnimation" | "spawnEffect"

function isSameAccessoryDesc(desc0: Instance, desc1: Instance) {
    return hasSameVal(desc0, desc1, "AssetId") &&
        hasSameVal(desc0, desc1, "AccessoryType") &&
        hasSameVal(desc0, desc1, "IsLayered") &&
        hasSameVal(desc0, desc1, "Puffiness") &&
        hasSameVal(desc0, desc1, "Order") &&
        isSameVector3(desc0.Prop("Position") as Vector3, desc1.Prop("Position") as Vector3) &&
        isSameVector3(desc0.Prop("Rotation") as Vector3, desc1.Prop("Rotation") as Vector3) &&
        isSameVector3(desc0.Prop("Scale") as Vector3, desc1.Prop("Scale") as Vector3)
}

function isSameMakeupDesc(desc0: Instance, desc1: Instance) {
    return hasSameVal(desc0, desc1, "AssetId") &&
        hasSameVal(desc0, desc1, "MakeupType") &&
        hasSameVal(desc0, desc1, "Order")
}

function moveAttachmentsToBase(rigPart: Instance) {
    let nextCollapse: Instance[] = rigPart.GetChildren()
    let cframeHierarchy: CFrame[] = new Array(nextCollapse.length).fill(new CFrame())

    while (nextCollapse.length > 0) {
        const newNextCollapse = []
        const newCFrameHierarchy = []

        for (let i = 0; i < nextCollapse.length; i++) {
            const child = nextCollapse[i]

            if (child.className !== "Bone" && child.className !== "Attachment" || !child.HasProperty("CFrame")) {
                continue
            }

            const selfCFrameHierarchy = cframeHierarchy[i]

            const originalCFrame = child.Prop("CFrame") as CFrame
            const newCFrame = selfCFrameHierarchy.multiply(originalCFrame)

            child.setProperty("CFrame", newCFrame)

            const childChildren = child.GetChildren()

            for (const childChild of childChildren) {
                newNextCollapse.push(childChild)
                newCFrameHierarchy.push(newCFrame)
            }

            child.setParent(rigPart)
        }

        nextCollapse = newNextCollapse
        cframeHierarchy = newCFrameHierarchy
    }
}

/**
 * @category InstanceWrapper
 */
export class HumanoidDescriptionWrapper extends InstanceWrapper {
    static className: string = "HumanoidDescription"
    static requiredProperties: string[] = [
        "Name",
        "BodyTypeScale",
        "ProportionScale",
        "WidthScale",
        "HeightScale",
        "DepthScale",
        "HeadScale",
        "ClimbAnimation",
        "FallAnimation",
        "IdleAnimation",
        "JumpAnimation",
        "MoodAnimation",
        "RunAnimation",
        "SwimAnimation",
        "WalkAnimation",
        "StaticFacialAnimation",
        "GraphicTShirt",
        "Pants",
        "Shirt",
        "Face",
        "_Gear",
        "_IsDynamicHead",
        "_SpawnEffect",
    ]

    cancelApply: boolean = false //apply changes to original description to reflect progress, this way we dont have to mark the entire old one dirty if we cancel OR combine comparison of both humanoid descriptions?

    setup() {
        // BASIC
        if (!this.instance.HasProperty("Name")) this.instance.addProperty(new Property("Name", DataType.String), this.instance.className)
        //stuff is missing here, but we dont care about it

        // SCALE
        if (!this.instance.HasProperty("BodyTypeScale")) this.instance.addProperty(new Property("BodyTypeScale", DataType.Float32), 0.0)
        if (!this.instance.HasProperty("ProportionScale")) this.instance.addProperty(new Property("ProportionScale", DataType.Float32), 0.0)

        if (!this.instance.HasProperty("WidthScale")) this.instance.addProperty(new Property("WidthScale", DataType.Float32), 1.0)
        if (!this.instance.HasProperty("HeightScale")) this.instance.addProperty(new Property("HeightScale", DataType.Float32), 1.0)
        if (!this.instance.HasProperty("DepthScale")) this.instance.addProperty(new Property("DepthScale", DataType.Float32), 1.0)
        if (!this.instance.HasProperty("HeadScale")) this.instance.addProperty(new Property("HeadScale", DataType.Float32), 1.0)
        
        // ANIMATION
        if (!this.instance.HasProperty("ClimbAnimation")) this.instance.addProperty(new Property("ClimbAnimation", DataType.Int64), 0n)
        if (!this.instance.HasProperty("FallAnimation")) this.instance.addProperty(new Property("FallAnimation", DataType.Int64), 0n)
        if (!this.instance.HasProperty("IdleAnimation")) this.instance.addProperty(new Property("IdleAnimation", DataType.Int64), 0n)
        if (!this.instance.HasProperty("JumpAnimation")) this.instance.addProperty(new Property("JumpAnimation", DataType.Int64), 0n)
        if (!this.instance.HasProperty("MoodAnimation")) this.instance.addProperty(new Property("MoodAnimation", DataType.Int64), 0n)
        if (!this.instance.HasProperty("RunAnimation")) this.instance.addProperty(new Property("RunAnimation", DataType.Int64), 0n)
        if (!this.instance.HasProperty("SwimAnimation")) this.instance.addProperty(new Property("SwimAnimation", DataType.Int64), 0n)
        if (!this.instance.HasProperty("WalkAnimation")) this.instance.addProperty(new Property("WalkAnimation", DataType.Int64), 0n)
        if (!this.instance.HasProperty("StaticFacialAnimation")) this.instance.addProperty(new Property("StaticFacialAnimation", DataType.Bool), false)

        // CLOTHES
        if (!this.instance.HasProperty("GraphicTShirt")) this.instance.addProperty(new Property("GraphicTShirt", DataType.Int64), 0n)
        if (!this.instance.HasProperty("Pants")) this.instance.addProperty(new Property("Pants", DataType.Int64), 0n)
        if (!this.instance.HasProperty("Shirt")) this.instance.addProperty(new Property("Shirt", DataType.Int64), 0n)

        // OTHER
        if (!this.instance.HasProperty("Face")) this.instance.addProperty(new Property("Face", DataType.Int64), 0n)

        // FAKE
        if (!this.instance.HasProperty("_Gear")) this.instance.addProperty(new Property("_Gear", DataType.NonSerializable), 0n)
        if (!this.instance.HasProperty("_IsDynamicHead")) this.instance.addProperty(new Property("_IsDynamicHead", DataType.NonSerializable), false)
        if (!this.instance.HasProperty("_SpawnEffect")) this.instance.addProperty(new Property("_SpawnEffect", DataType.NonSerializable), false)

        //many properties are missing because theyre not actually serialized, check for accessorydescriptions and bodypartdescriptions that are children
    }

    reset() {
        this.instance.setProperty("Name", "HumanoidDescription")

        this.instance.setProperty("BodyTypeScale", 0)
        this.instance.setProperty("ProportionScale", 0)

        this.instance.setProperty("WidthScale", 1)
        this.instance.setProperty("HeightScale", 1)
        this.instance.setProperty("DepthScale", 1)
        this.instance.setProperty("HeadScale", 1)

        this.instance.setProperty("ClimbAnimation", 0n)
        this.instance.setProperty("FallAnimation", 0n)
        this.instance.setProperty("IdleAnimation", 0n)
        this.instance.setProperty("JumpAnimation", 0n)
        this.instance.setProperty("MoodAnimation", 0n)
        this.instance.setProperty("RunAnimation", 0n)
        this.instance.setProperty("SwimAnimation", 0n)
        this.instance.setProperty("WalkAnimation", 0n)

        this.instance.setProperty("GraphicTShirt", 0n)
        this.instance.setProperty("Pants", 0n)
        this.instance.setProperty("Shirt", 0n)

        this.instance.setProperty("Face", 0n)

        this.instance.setProperty("_Gear", 0n)

        for (const child of this.instance.GetChildren()) {
            child.Destroy()
        }
    }

    /**
     * @returns [diffs, addedAccessories, removedAccessories]
    */
    compare(originalW: HumanoidDescriptionWrapper): [HumanoidDescriptionDiff[], bigint[], bigint[], bigint[], bigint[]] {
        const self = this.instance
        const other = originalW.instance

        const diffs: HumanoidDescriptionDiff[] = []

        // SCALE
        const scaleSame = hasSameValFloat(self, other, "BodyTypeScale") &&
                            hasSameValFloat(self, other, "ProportionScale") &&
                            hasSameValFloat(self, other, "WidthScale") &&
                            hasSameValFloat(self, other, "HeightScale") &&
                            hasSameValFloat(self, other, "DepthScale") &&
                            hasSameValFloat(self, other, "HeadScale")
        
        if (!scaleSame) {
            diffs.push("scale")
        }

        // ANIMATION
        const animationSame = hasSameVal(self, other, "ClimbAnimation") &&
                                hasSameVal(self, other, "FallAnimation") &&
                                hasSameVal(self, other, "IdleAnimation") &&
                                hasSameVal(self, other, "JumpAnimation") &&
                                hasSameVal(self, other, "MoodAnimation") &&
                                hasSameVal(self, other, "RunAnimation") &&
                                hasSameVal(self, other, "SwimAnimation") &&
                                hasSameVal(self, other, "WalkAnimation")
        
        if (!animationSame) {
            diffs.push("animation")
        }

        // BODY COLORS & BODY PARTS
        let bodyColorsSame = true
        let bodyPartsSame = true

        for (const bodyPart of AllBodyParts) {
            const originalBodyPartColor = originalW.getBodyPartColor(bodyPart)
            const newBodyPartColor = this.getBodyPartColor(bodyPart)

            if (!originalBodyPartColor || !newBodyPartColor || !isSameColor(originalBodyPartColor, newBodyPartColor)) {
                bodyColorsSame = false
            }
            if (this.getBodyPartId(bodyPart) !== originalW.getBodyPartId(bodyPart)) {
                bodyPartsSame = false
            }
            if (this.getBodyPartHeadShape(bodyPart) !== originalW.getBodyPartHeadShape(bodyPart)) {
                bodyPartsSame = false
            }
        }

        if (!bodyColorsSame) {
            diffs.push("bodyColor")
        }
        if (!bodyPartsSame) {
            diffs.push("bodyPart")
        }
        if (this.instance.Prop("StaticFacialAnimation") !== originalW.instance.Prop("StaticFacialAnimation")) {
            diffs.push("staticFacialAnimation")
        }

        // CLOTHING
        const clothingSame = hasSameVal(self, other, "Shirt") &&
                            hasSameVal(self, other, "Pants") &&
                            hasSameVal(self, other, "GraphicTShirt")
        
        if (!clothingSame) {
            diffs.push("clothing")
        }

        // FACE
        const faceSame = hasSameVal(self, other, "Face") && hasSameVal(self, other, "_IsDynamicHead")

        if (!faceSame) {
            diffs.push("face")
        }

        // GEAR
        const gearSame = hasSameVal(self, other, "_Gear")
        if (!gearSame) {
            diffs.push("gear")
        }

        // SPAWNEFFECT
        const spawnEffectSame = hasSameVal(self, other, "_SpawnEffect")
        if (!spawnEffectSame) {
            diffs.push("spawnEffect")
        }

        //ACCESSORIES
        let accessoriesSame = true
        const selfAccessoryDescriptions = this.getAccessoryDescriptions()
        const otherAccessoryDescriptions = originalW.getAccessoryDescriptions()

        if (selfAccessoryDescriptions.length !== otherAccessoryDescriptions.length) {
            accessoriesSame = false
        } else {
            for (const desc of selfAccessoryDescriptions) {
                let foundSame = false

                for (const otherDesc of otherAccessoryDescriptions) {
                    if (isSameAccessoryDesc(desc, otherDesc)) {
                        foundSame = true
                        break
                    }
                }

                if (!foundSame) {
                    accessoriesSame = false
                    break
                }
            }
        }

        if (!accessoriesSame) {
            diffs.push("accessory")
        }
        
        //MAKEUP
        let makeupSame = true
        const selfMakeupDescriptions = this.getMakeupDescriptions()
        const otherMakeupDescriptions = originalW.getMakeupDescriptions()

        if (selfMakeupDescriptions.length !== otherMakeupDescriptions.length) {
            makeupSame = false
        } else {
            for (const desc of selfMakeupDescriptions) {
                let foundSame = false

                for (const otherDesc of otherMakeupDescriptions) {
                    if (isSameMakeupDesc(desc, otherDesc)) {
                        foundSame = true
                        break
                    }
                }

                if (!foundSame) {
                    makeupSame = false
                    break
                }
            }
        }

        if (!makeupSame) {
            diffs.push("makeup")
        }

        //ADDED AND REMOVED ACCESSORIES
        const originalIdList = originalW.getAccessoryIds()
        const newIdList = this.getAccessoryIds()

        const addedIds: bigint[] = []
        const removedIds: bigint[] = []

        for (const id of newIdList) {
            if (!originalIdList.includes(id)) {
                addedIds.push(id)
            }
        }

        for (const id of originalIdList) {
            if (!newIdList.includes(id)) {
                removedIds.push(id)
            }
        }

        //ADDED AND REMOVED MAKEUP
        const originalMakeupIdList = originalW.getMakeupIds()
        const newMakeupIdList = this.getMakeupIds()

        const addedMakeupIds: bigint[] = []
        const removedMakeupIds: bigint[] = []

        for (const id of newMakeupIdList) {
            if (!originalMakeupIdList.includes(id)) {
                addedMakeupIds.push(id)
            }
        }

        for (const id of originalMakeupIdList) {
            if (!newMakeupIdList.includes(id)) {
                removedMakeupIds.push(id)
            }
        }

        return [diffs, addedIds, removedIds, addedMakeupIds, removedMakeupIds]
    }

    getMakeupDescriptions(): Instance[] {
        const makeupDescriptions: Instance[] = []

        for (const child of this.instance.GetChildren()) {
            if (child.className === "MakeupDescription") {
                makeupDescriptions.push(child)
            }
        }

        return makeupDescriptions
    }

    getMakeupIds(): bigint[] {
        const descs = this.getMakeupDescriptions()
        const ids: bigint[] = []

        for (const desc of descs) {
            ids.push(desc.Prop("AssetId") as bigint)
        }

        return ids
    }

    getMakeupDescriptionWithId(id: bigint): Instance | undefined {
        for (const desc of this.getMakeupDescriptions()) {
            if (desc.Prop("AssetId") as bigint === id) {
                return desc
            }
        }

        return undefined
    }

    getAccessoryDescriptions(): Instance[] {
        const accessoryDescriptions: Instance[] = []

        for (const child of this.instance.GetChildren()) {
            if (child.className === "AccessoryDescription") {
                accessoryDescriptions.push(child)
            }
        }

        return accessoryDescriptions
    }

    getAccessoryIds(): bigint[] {
        const descs = this.getAccessoryDescriptions()
        const ids: bigint[] = []

        for (const desc of descs) {
            ids.push(desc.Prop("AssetId") as bigint)
        }

        return ids
    }

    getAccessoryDescriptionWithId(id: bigint): Instance | undefined {
        for (const desc of this.getAccessoryDescriptions()) {
            if (desc.Prop("AssetId") as bigint === id) {
                return desc
            }
        }

        return undefined
    }

    getBodyPartDescription(bodyPart: number): Instance | undefined {
        for (const child of this.instance.GetChildren()) {
            if (child.className === "BodyPartDescription") {
                if (child.Prop("BodyPart") === bodyPart) {
                    return child
                }
            }
        }
    }

    getBodyPartColor(bodyPart: number): Color3 | undefined {
        const bodyPartDesc = this.getBodyPartDescription(bodyPart)
        if (bodyPartDesc) {
            return bodyPartDesc.Prop("Color") as Color3
        }
    }

    setBodyPartId(bodyPart: number, id: bigint) {
        const bodyPartDesc = this.getBodyPartDescription(bodyPart)
        if (bodyPartDesc) {
            bodyPartDesc.setProperty("AssetId", id)
        }
    }

    setBodyPartHeadShape(bodyPart: number, headShape: string) {
        const bodyPartDesc = this.getBodyPartDescription(bodyPart)
        if (bodyPartDesc) {
            bodyPartDesc.setProperty("HeadShape", headShape)
        }
    }

    getBodyPartId(bodyPart: number): bigint {
        const bodyPartDesc = this.getBodyPartDescription(bodyPart)
        if (bodyPartDesc) {
            return bodyPartDesc.Prop("AssetId") as bigint
        }

        return 0n
    }

    getBodyPartHeadShape(bodyPart: number): string {
        const bodyPartDesc = this.getBodyPartDescription(bodyPart)
        if (bodyPartDesc) {
            return bodyPartDesc.Prop("HeadShape") as string
        }

        return ""
    }

    createRigData(): RigData | undefined {
        const humanoid = this.instance.parent
        const rig = humanoid?.parent

        if (rig) {
            const mockOutfit = new Outfit()
            mockOutfit.playerAvatarType = AvatarType.R15
            mockOutfit.scale.bodyType = this.instance.Prop("BodyTypeScale") as number
            mockOutfit.scale.proportion = this.instance.Prop("ProportionScale") as number

            mockOutfit.scale.width = this.instance.Prop("WidthScale") as number
            mockOutfit.scale.height = this.instance.Prop("HeightScale") as number
            mockOutfit.scale.depth = this.instance.Prop("DepthScale") as number
            mockOutfit.scale.head = this.instance.Prop("HeadScale") as number

            const self: RigData = {
                "outfit": mockOutfit,
                "rig": rig,
                "cumulativeStepHeightLeft": 0.0,
                "cumulativeStepHeightRight": 0.0,
                "cumulativeLegLeft": 0.0,
                "cumulativeLegRight": 0.0,
                "stepHeight": 0.0,
                "bodyScale": new Vector3(mockOutfit.scale.width, mockOutfit.scale.height, mockOutfit.scale.depth),
                "headScale": mockOutfit.scale.head
            }

            return self
        } else {
            return undefined
        }
    }

    /**
     * Update the data of the HumanoidDescription to match that inside an Outfit
     * @param outfit 
     * @returns HumanoidDescription or Response if it fails
     */
    async fromOutfit(outfit: Outfit): Promise<Instance | Response> {
        // SCALE
        this.instance.setProperty("BodyTypeScale", outfit.scale.bodyType)
        this.instance.setProperty("ProportionScale", outfit.scale.proportion)

        this.instance.setProperty("WidthScale", outfit.scale.width)
        this.instance.setProperty("HeightScale", outfit.scale.height)
        this.instance.setProperty("DepthScale", outfit.scale.depth)
        this.instance.setProperty("HeadScale", outfit.scale.head)

        // BODY COLORS
        const headDescriptionWrapper = new BodyPartDescriptionWrapper(new Instance("BodyPartDescription"))
        const torsoDescriptionWrapper = new BodyPartDescriptionWrapper(new Instance("BodyPartDescription"))

        const rightArmDescriptionWrapper = new BodyPartDescriptionWrapper(new Instance("BodyPartDescription"))
        const leftArmDescriptionWrapper = new BodyPartDescriptionWrapper(new Instance("BodyPartDescription"))

        const rightLegDescriptionWrapper = new BodyPartDescriptionWrapper(new Instance("BodyPartDescription"))
        const leftLegDescriptionWrapper = new BodyPartDescriptionWrapper(new Instance("BodyPartDescription"))

        let bodyColors = outfit.bodyColors
        let bodyColor3s: BodyColor3s | undefined = undefined

        if (bodyColors.colorType === "BrickColor") {
            bodyColors = bodyColors as BodyColors
            bodyColor3s = bodyColors.toColor3()
        } else {
            bodyColor3s = bodyColors as BodyColor3s
        }

        headDescriptionWrapper.instance.setProperty("BodyPart", BodyPart.Head)
        headDescriptionWrapper.instance.setProperty("Color", hexToColor3(bodyColor3s.headColor3))
        torsoDescriptionWrapper.instance.setProperty("BodyPart", BodyPart.Torso)
        torsoDescriptionWrapper.instance.setProperty("Color", hexToColor3(bodyColor3s.torsoColor3))

        rightArmDescriptionWrapper.instance.setProperty("BodyPart", BodyPart.RightArm)
        rightArmDescriptionWrapper.instance.setProperty("Color", hexToColor3(bodyColor3s.rightArmColor3))
        leftArmDescriptionWrapper.instance.setProperty("BodyPart", BodyPart.LeftArm)
        leftArmDescriptionWrapper.instance.setProperty("Color", hexToColor3(bodyColor3s.leftArmColor3))

        rightLegDescriptionWrapper.instance.setProperty("BodyPart", BodyPart.RightLeg)
        rightLegDescriptionWrapper.instance.setProperty("Color", hexToColor3(bodyColor3s.rightLegColor3))
        leftLegDescriptionWrapper.instance.setProperty("BodyPart", BodyPart.LeftLeg)
        leftLegDescriptionWrapper.instance.setProperty("Color", hexToColor3(bodyColor3s.leftLegColor3))

        headDescriptionWrapper.instance.setParent(this.instance)
        torsoDescriptionWrapper.instance.setParent(this.instance)

        rightArmDescriptionWrapper.instance.setParent(this.instance)
        leftArmDescriptionWrapper.instance.setParent(this.instance)

        rightLegDescriptionWrapper.instance.setParent(this.instance)
        leftLegDescriptionWrapper.instance.setParent(this.instance)

        //default clothing
        if (!outfit.containsAssetType("Pants")) {
            const torsoColor = hexToRgb(bodyColor3s.torsoColor3) || {r: 0, g: 0, b: 0}
            const leftLegColor = hexToRgb(bodyColor3s.leftLegColor3) || {r: 0, g: 0, b: 0}
            const rightLegColor = hexToRgb(bodyColor3s.rightLegColor3) || {r: 0, g: 0, b: 0}

            const minDeltaE = Math.min(delta_CIEDE2000(torsoColor, leftLegColor), delta_CIEDE2000(torsoColor, rightLegColor))

            if (minDeltaE <= minimumDeltaEBodyColorDifference) {
                const defaultClothesIndex = Number(outfit.creatorId || outfit.id || 1) % defaultShirtAssetIds.length

                //create default pants
                this.instance.setProperty("Pants", BigInt(defaultPantAssetIds[defaultClothesIndex]))

                //create default shirt
                if (!outfit.containsAssetType("Shirt")) {
                    this.instance.setProperty("Shirt", BigInt(defaultShirtAssetIds[defaultClothesIndex]))
                }
            }
        }

        // ASSETS
        const assetPromises: Promise<undefined | Response>[] = []

        for (const asset of outfit.assets) {
            const assetType = asset.assetType.name

            //this doesnt work so just do it manually ig
            /*if (assetType === "Model") {
                const rbx = await API.Asset.GetRBX(`rbxassetid://${asset.id}`)
                if (!(rbx instanceof Response)) {
                    //auto determine asset type
                    const root = rbx.generateTree()
                    const decal = root.FindFirstChildOfClass("Decal")
                    if (decal && decal.Prop("Name") === "face") {
                        assetType = "face"
                    } else {
                        assetType = "FaceMakeup"
                    }

                    const shirt = root.FindFirstChildOfClass("Shirt")
                    if (shirt) {
                        assetType = "Shirt"
                    }
                    
                    const shirtGraphic = root.FindFirstChildOfClass("ShirtGraphic")
                    if (shirtGraphic) {
                        assetType = "TShirt"
                    }

                    const pants = root.FindFirstChildOfClass("Pants")
                    if (pants) {
                        assetType = "Pants"
                    }

                    const accessory = root.FindFirstChildOfClass("Accessory")
                    if (accessory) {
                        assetType = "Hat"
                        const handle = accessory.FindFirstChild("Handle")
                        if (handle) {
                            const wrapLayer = handle.FindFirstChildOfClass("WrapLayer")
                            if (wrapLayer) {
                                assetType = "PantsAccessory"
                            }
                        }
                    }
                }
            }*/

            if (asset.meta?.staticFacialAnimation) {
                this.instance.setProperty("StaticFacialAnimation", true)
            }

            switch (assetType) {
                    case "TShirt":
                        this.instance.setProperty("GraphicTShirt", BigInt(asset.id))
                        break
                    case "Shirt":
                        this.instance.setProperty("Shirt", BigInt(asset.id))
                        break
                    case "Pants":
                        this.instance.setProperty("Pants", BigInt(asset.id))
                        break
                    case "Face":
                        this.instance.setProperty("Face", BigInt(asset.id))
                        break
                    case "Hat":
                    case "HairAccessory":
                    case "FaceAccessory":
                    case "NeckAccessory":
                    case "ShoulderAccessory":
                    case "FrontAccessory":
                    case "BackAccessory":
                    case "WaistAccessory":
                    case "TShirtAccessory":
                    case "ShirtAccessory":
                    case "PantsAccessory":
                    case "JacketAccessory":
                    case "SweaterAccessory":
                    case "ShortsAccessory":
                    case "LeftShoeAccessory":
                    case "RightShoeAccessory":
                    case "DressSkirtAccessory":
                    case "EyebrowAccessory":
                    case "EyelashAccessory":
                        {
                            const accessoryType = AssetTypeToAccessoryType[assetType]

                            const accessoryDescriptionWrapper = new AccessoryDescriptionWrapper(new Instance("AccessoryDescription"))
                            const instance = accessoryDescriptionWrapper.instance
                            instance.setProperty("AssetId", BigInt(asset.id))
                            instance.setProperty("AccessoryType", accessoryType)

                            if (accessoryType === AccessoryType.Hair) {
                                assetPromises.push(new Promise((resolve) => {
                                    API.Asset.IsLayered(asset.id).then((isLayered) => {
                                        if (isLayered instanceof Response) {
                                            warn(true, "Failed to get isLayered", isLayered)
                                            resolve(isLayered)
                                        } else {
                                            if (!instance.destroyed) {
                                                instance.setProperty("IsLayered", true)
                                            }
                                            resolve(undefined)
                                        }
                                    })
                                }))
                            } else if (NeverLayeredAccessoryTypes.includes(accessoryType)) {
                                instance.setProperty("IsLayered", false)
                            } else {
                                instance.setProperty("IsLayered", true)
                            }

                            instance.setProperty("Puffiness", 1.0) //this is deprecated
                            if (asset.meta?.order !== undefined) {
                                instance.setProperty("Order", asset.meta.order)
                            }

                            if (asset.meta?.position) {
                                const positionVector3 = new Vector3()
                                positionVector3.X = asset.meta.position.X
                                positionVector3.Y = asset.meta.position.Y
                                positionVector3.Z = asset.meta.position.Z
                                instance.setProperty("Position", positionVector3)
                            }

                            if (asset.meta?.rotation) {
                                const rotationVector3 = new Vector3()
                                rotationVector3.X = asset.meta.rotation.X
                                rotationVector3.Y = asset.meta.rotation.Y
                                rotationVector3.Z = asset.meta.rotation.Z
                                instance.setProperty("Rotation", rotationVector3)
                            }

                            if (asset.meta?.scale) {
                                const scaleVector3 = new Vector3()
                                scaleVector3.X = asset.meta.scale.X
                                scaleVector3.Y = asset.meta.scale.Y
                                scaleVector3.Z = asset.meta.scale.Z
                                instance.setProperty("Scale", scaleVector3)
                            }

                            instance.setParent(this.instance)
                        }
                        break
                    case "Torso":
                    case "LeftLeg":
                    case "RightLeg":
                    case "LeftArm":
                    case "RightArm":
                    case "Head":
                    case "DynamicHead":
                        {
                            let bodyPartName = assetType
                            if (bodyPartName === "DynamicHead") {
                                bodyPartName = "Head"
                                this.instance.setProperty("_IsDynamicHead", true)
                            }

                            const bodyPart = BodyPart[bodyPartName]
                            this.setBodyPartId(bodyPart, BigInt(asset.id))
                            if (asset.meta?.headShape && assetType === "DynamicHead") {
                                this.setBodyPartHeadShape(bodyPart, asset.meta?.headShape)
                            }
                        }
                        break
                    case "ClimbAnimation":
                    case "FallAnimation":
                    case "IdleAnimation":
                    case "JumpAnimation":
                    case "RunAnimation":
                    case "SwimAnimation":
                    case "WalkAnimation":
                    case "MoodAnimation":
                        {
                            this.instance.setProperty(assetType, BigInt(asset.id))
                        }
                        break
                    case "FaceMakeup":
                    case "LipMakeup":
                    case "EyeMakeup":
                    case "Model": //added this here for testing
                        {
                            const makeupType = assetType === "Model" ? AssetTypeToMakeupType.FaceMakeup : AssetTypeToMakeupType[assetType]

                            const makeupDescriptionWrapper = new MakeupDescriptionWrapper(new Instance("MakeupDescription"))
                            const instance = makeupDescriptionWrapper.instance
                            instance.setProperty("AssetId", BigInt(asset.id))
                            instance.setProperty("MakeupType", makeupType)
                            instance.setProperty("Order", asset.meta?.order || 1)

                            instance.setParent(this.instance)
                        }
                        break
                    case "Gear":
                        {
                            this.instance.setProperty("_Gear", asset.id)
                        }
                        break
                    case "AvatarSpawnEffect":
                        {
                            this.instance.setProperty("_SpawnEffect", asset.id)
                        }
                        break
                    default:
                        warn(true, `Unsupported assetType: ${asset.assetType.name}`)
            }
        }

        const results = await Promise.all(assetPromises)
        for (const result of results) {
            if (result) {
                return result
            }
        }

        return this.instance
    }

    private _applyScale(humanoid: Instance) {
        const rig = humanoid.parent
        if (!rig) {
            return
        }

        const avatarType = humanoid.Prop("RigType") === HumanoidRigType.R15 ? AvatarType.R15 : AvatarType.R6

        //create mock outfit for ease of use and old api compatibility
        const mockOutfit = new Outfit()
        mockOutfit.playerAvatarType = AvatarType.R15
        mockOutfit.scale.bodyType = this.instance.Prop("BodyTypeScale") as number
        mockOutfit.scale.proportion = this.instance.Prop("ProportionScale") as number

        mockOutfit.scale.width = this.instance.Prop("WidthScale") as number
        mockOutfit.scale.height = this.instance.Prop("HeightScale") as number
        mockOutfit.scale.depth = this.instance.Prop("DepthScale") as number
        mockOutfit.scale.head = this.instance.Prop("HeadScale") as number

        //update number values
        const bodyTypeValue = humanoid.FindFirstChild("BodyTypeScale")
        const bodyProportionValue = humanoid.FindFirstChild("BodyProportionScale")

        const bodyWidthScaleValue = humanoid.FindFirstChild("BodyWidthScale")
        const bodyHeightScaleValue = humanoid.FindFirstChild("BodyHeightScale")
        const bodyDepthScaleValue = humanoid.FindFirstChild("BodyDepthScale")
        const headScaleValue = humanoid.FindFirstChild("HeadScale")

        bodyTypeValue?.setProperty("Value", mockOutfit.scale.bodyType)
        bodyProportionValue?.setProperty("Value", mockOutfit.scale.proportion)

        bodyWidthScaleValue?.setProperty("Value", mockOutfit.scale.width)
        bodyHeightScaleValue?.setProperty("Value", mockOutfit.scale.height)
        bodyDepthScaleValue?.setProperty("Value", mockOutfit.scale.depth)
        headScaleValue?.setProperty("Value", mockOutfit.scale.head)

        //apply scale
        let scaleInfo = null

        if (avatarType === AvatarType.R15) {
            scaleInfo = ScaleCharacter(rig, mockOutfit, this.instance)
        } else {
            const children = rig.GetChildren()
            for (const child of children) {
                if (child.className === "Accessory") {
                    //BUG: Roblox scales accessories even in R6, it's also inconsistent and sometimes some accessories may not be scaled
                    //Also this is neccessary here because the code below adjusts accessories, maybe thats why roblox also does it?
                    ScaleAccessory(child, new Vector3(1,1,1), new Vector3(1,1,1), null, null, rig, this.instance)
                }
            }
        }

        //align feet with ground
        if (scaleInfo) {
            const hrp = rig.FindFirstChild("HumanoidRootPart")
            if (hrp) {
                const cf = (hrp.Prop("CFrame") as CFrame).clone()
                cf.Position[1] += scaleInfo.stepHeight - (humanoid.Prop("HipHeight") as number)
                hrp.setProperty("CFrame", cf)
            }

            humanoid.setProperty("HipHeight", scaleInfo.stepHeight)
        }

        //recalculate motor6ds
        for (const child of rig.GetDescendants()) {
            if (child.className === "Motor6D" || child.className === "Weld") {
                child.setProperty("C0", child.Prop("C0"))
            }
        }
    }

    private _applyBodyColors(humanoid: Instance) {
        const rig = humanoid.parent
        if (!rig) {
            return
        }

        const bodyColors = rig.FindFirstChildOfClass("BodyColors")
        if (bodyColors) {
            bodyColors.setProperty("HeadColor3", this.getBodyPartColor(BodyPart.Head))
            bodyColors.setProperty("TorsoColor3", this.getBodyPartColor(BodyPart.Torso))

            bodyColors.setProperty("LeftArmColor3", this.getBodyPartColor(BodyPart.LeftArm))
            bodyColors.setProperty("RightArmColor3", this.getBodyPartColor(BodyPart.RightArm))

            bodyColors.setProperty("LeftLegColor3", this.getBodyPartColor(BodyPart.LeftLeg))
            bodyColors.setProperty("RightLegColor3", this.getBodyPartColor(BodyPart.RightLeg))
        }
    }

    /**
     * @returns undefined on success
     */
    private async _applyBodyParts(humanoid: Instance, toChange = AllBodyParts): Promise<Response | undefined> {
        const rig = humanoid.parent
        if (!rig) {
            return undefined
        }

        const avatarType = humanoid.Prop("RigType") === HumanoidRigType.R15 ? AvatarType.R15 : AvatarType.R6

        const promises: Promise<undefined | Response>[] = []

        for (const bodyPart of toChange) {
            const assetId = this.getBodyPartId(bodyPart)
            if (assetId > 0) {
                promises.push(new Promise((resolve) => {
                    let headers: HeadersInit | undefined = undefined
                    if (avatarType === AvatarType.R15 && bodyPart === BodyPart.Head) {
                        headers = {"Roblox-AssetFormat":"avatar_meshpart_head"}
                    }

                    const headShape = this.getBodyPartHeadShape(BodyPart.Head)
                    
                    let contentRepresentationPriorityList = undefined
                    if (bodyPart === BodyPart.Head && headShape.length > 0) {
                        contentRepresentationPriorityList = [{"format": avatarType === AvatarType.R15 ? headShape : `${headShape}_SpecialMesh`,"majorVersion":"1"}]
                        if (avatarType === AvatarType.R15) {
                            contentRepresentationPriorityList.push({"format":"avatar_meshpart_head","majorVersion":"1"})
                        }
                        headers = undefined
                    }

                    //get body part
                    API.Asset.GetRBX(`rbxassetid://${assetId}`, headers, contentRepresentationPriorityList).then(bodyPartRBX => {
                        if (this.cancelApply) resolve(undefined)
                        if (!(bodyPartRBX instanceof RBX)) {
                            resolve(bodyPartRBX)
                        } else {
                            const dataModel = bodyPartRBX.generateTree()

                            //non head body parts
                            if (bodyPart !== BodyPart.Head) {
                                if (avatarType === AvatarType.R6) { //r6
                                    const R6Folder = dataModel.FindFirstChild("R6")
                                    let characterMesh = undefined

                                    if (R6Folder) {
                                        characterMesh = R6Folder.FindFirstChildOfClass("CharacterMesh")
                                    } else {
                                        characterMesh = dataModel.FindFirstChildOfClass("CharacterMesh")
                                    }
                                    
                                    for (const oldCharacterMesh of rig.GetChildren()) {
                                        if (oldCharacterMesh.className === "CharacterMesh") {
                                            if (oldCharacterMesh.Prop("BodyPart") === bodyPart) {
                                                oldCharacterMesh.Destroy()
                                            }
                                        }
                                    }

                                    if (characterMesh) {
                                        characterMesh.setParent(rig)
                                    }
                                    
                                } else { //r15
                                    let R15Folder = dataModel.FindFirstChild("R15ArtistIntent")
                                    if (!R15Folder || R15Folder.GetChildren().length === 0) {
                                        R15Folder = dataModel.FindFirstChild("R15Fixed")
                                    }

                                    if (R15Folder) {
                                        const children = R15Folder.GetChildren()
                                        for (const child of children) {
                                            if (!FLAGS.AVATAR_JOINT_UPGRADE) {
                                                moveAttachmentsToBase(child)
                                            }
                                            for (const childChild of child.GetChildren()) {
                                                if (childChild.IsA("JointInstance") || childChild.IsA("AnimationConstraint")) {
                                                    childChild.Destroy()
                                                }
                                            }

                                            replaceBodyPart(rig, child)
                                        }
                                    }
                                }

                                resolve(undefined)
                            } else { //head bodypart
                                const canHaveFace = !(this.instance.Prop("_IsDynamicHead") as boolean)
                                const head = rig.FindFirstChild("Head")

                                if (avatarType === AvatarType.R6) { //r6
                                    const headMesh = dataModel.FindFirstChildOfClass("SpecialMesh")
                                    if (headMesh) {
                                        const bodyHeadMesh = head?.FindFirstChildOfClass("SpecialMesh")
                                        if (bodyHeadMesh) {
                                            bodyHeadMesh.Destroy()
                                        }

                                        headMesh.setParent(rig.FindFirstChild("Head"))
                                    } else {
                                        const headMesh = dataModel.FindFirstChildOfClass("MeshPart")
                                        if (headMesh) {
                                            const bodyHeadMesh = rig.FindFirstChild("Head")?.FindFirstChildOfClass("SpecialMesh")
                                            if (bodyHeadMesh) {
                                                bodyHeadMesh.setProperty("MeshType", MeshType.FileMesh)
                                                bodyHeadMesh.setProperty("MeshId", headMesh.Prop("MeshId"))
                                                bodyHeadMesh.setProperty("TextureId", headMesh.Prop("TextureID"))
                                                bodyHeadMesh.setProperty("Scale", new Vector3(1,1,1))
                                                bodyHeadMesh.setProperty("Offset", new Vector3(0,0,0))
                                                bodyHeadMesh.setProperty("VertexColor", new Vector3(1,1,1))
                                            }
                                        }
                                    }
                                } else { //r15
                                    const head = dataModel.FindFirstChildOfClass("MeshPart")

                                    if (head) {
                                        for (const childChild of head.GetChildren()) {
                                            if (childChild.IsA("JointInstance") || childChild.IsA("AnimationConstraint")) {
                                                childChild.Destroy()
                                            }
                                        }

                                        if (!FLAGS.AVATAR_JOINT_UPGRADE) {
                                            moveAttachmentsToBase(head)
                                        }
                                        replaceBodyPart(rig, head)
                                    }
                                }

                                log(false, canHaveFace)
                                const newHead = rig.FindFirstChild("Head")
                                if (!canHaveFace && newHead) {
                                    const face = newHead.FindFirstChild("face")
                                    if (face) {
                                        face.Destroy()
                                    }
                                }

                                /*this._applyFace(humanoid, auth).then(result => {
                                    if (!result) {
                                        resolve(undefined)
                                    } else {
                                        resolve(result)
                                    }
                                })*/
                               resolve(undefined)
                            }

                            dataModel.Destroy()
                        }
                    })
                }))
            } else {
                promises.push(new Promise((resolve) => {
                    API.Asset.GetRBX(avatarType === AvatarType.R6 ? "roavatar://RigR6.rbxm" : "roavatar://RigR15.rbxm", undefined).then(result => {
                        if (this.cancelApply) resolve(undefined)
                        if (result instanceof RBX) {
                            const dataModel = result.generateTree()
                            const rigSource = dataModel.GetChildren()[0]
                            if (rigSource) {
                                for (const bodyPartName of BodyPartEnumToNames[bodyPart]) {
                                    if (avatarType === AvatarType.R15) {
                                        const bodyPartPart = rigSource.FindFirstChild(bodyPartName)
                                        if (bodyPartPart) {
                                            replaceBodyPart(rig, bodyPartPart)
                                        }
                                    } else if (avatarType === AvatarType.R6) {
                                        if (bodyPart !== BodyPart.Head) {
                                            let replacementCharacterMesh = undefined

                                            for (const newCharacterMesh of rigSource.GetChildren()) {
                                                if (newCharacterMesh.className === "CharacterMesh") {
                                                    if (newCharacterMesh.Prop("BodyPart") === bodyPart) {
                                                        replacementCharacterMesh = newCharacterMesh
                                                    }
                                                }
                                            }

                                            for (const oldCharacterMesh of rig.GetChildren()) {
                                                if (oldCharacterMesh.className === "CharacterMesh") {
                                                    if (oldCharacterMesh.Prop("BodyPart") === bodyPart) {
                                                        oldCharacterMesh.Destroy()
                                                    }
                                                }
                                            }

                                            if (replacementCharacterMesh) {
                                                replacementCharacterMesh.setParent(rig)
                                            }
                                        } else {
                                            const head = rigSource.FindFirstChild("Head")
                                            if (head) {
                                                const originalHead = rig.FindFirstChild("Head")
                                                if (originalHead) {
                                                    const originalHeadMesh = originalHead.FindFirstChildOfClass("SpecialMesh")
                                                    if (originalHeadMesh) {
                                                        originalHeadMesh.Destroy()
                                                    }

                                                    const headMesh = head.FindFirstChildOfClass("SpecialMesh")
                                                    if (headMesh) {
                                                        headMesh.setParent(originalHead)
                                                    }
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                            dataModel.Destroy()
                            resolve(undefined)
                        } else {
                            resolve(result)
                        }
                    })
                }))
            }
        }

        const values = await Promise.all(promises)
        if (this.cancelApply) return undefined
        
        for (const value of values) {
            if (value) {
                return value
            }
        }

        return undefined
    }

    /**
     * @returns undefined on success
     */
    private async _applyClothing(humanoid: Instance, toChange: ClothingDiffType[] = ["Shirt", "Pants", "GraphicTShirt"]): Promise<undefined | Response> {
        const rig = humanoid.parent
        if (!rig) {
            return undefined
        }

        const promises: Promise<undefined | Response>[] = []

        for (const change of toChange) {
            const id = this.instance.Prop(change) as bigint

            if (id > 0) {
                promises.push(new Promise((resolve) => {
                    API.Asset.GetRBX(`rbxassetid://${id}`, undefined).then(rbx => {
                        if (this.cancelApply) resolve(undefined)
                        if (rbx instanceof RBX) {
                            const dataModel = rbx.generateTree()
                            const asset = dataModel.GetChildren()[0]
                            if (asset && ["Shirt","Pants","ShirtGraphic"].includes(asset.className)) {
                                const assetClassName = asset.className
                                const originalAsset = rig.FindFirstChildOfClass(assetClassName)
                                if (originalAsset) {
                                    originalAsset.Destroy()
                                }

                                asset.setParent(rig)
                            } else {
                                warn(false, `Clothing asset does not exist or is invalid`)
                            }
                            dataModel.Destroy()
                            resolve(undefined)
                        } else {
                            resolve(rbx)
                        }
                    })
                }))
            } else {
                let className: string = change
                if (className === "GraphicTShirt") {
                    className = "ShirtGraphic"
                }

                const originalAsset = rig.FindFirstChildOfClass(className)
                if (originalAsset) {
                    originalAsset.Destroy()
                }
            }
        }

        const values = await Promise.all(promises)
        if (this.cancelApply) return undefined

        for (const value of values) {
            if (value) {
                return value
            }
        }

        return undefined
    }

    /**
     * @returns undefined on success
     */
    private async _applyFace(humanoid: Instance): Promise<undefined | Response> {
        const rig = humanoid.parent
        if (!rig) {
            return undefined
        }

        const id = this.instance.Prop("Face") as bigint

        const canHaveFace = !(this.instance.Prop("_IsDynamicHead") as boolean)
        if (!canHaveFace) return

        if (id > 0) {
            const rbx = await API.Asset.GetRBX(`rbxassetid://${id}`, undefined)
            if (this.cancelApply) return undefined
            if (rbx instanceof RBX) {
                const dataModel = rbx.generateTree()
                const face = dataModel.GetChildren()[0]
                if (face && face.className === "Decal") {
                    const head = rig.FindFirstChild("Head")
                    if (head) {
                        const children = head.GetChildren()
                        for (const child of children) {
                            if (child.className === "Decal" && child.GetChildren().length === 0) {
                                child.Destroy()
                            }
                        }
                        //if (!head.FindFirstChildOfClass("FaceControls")) { //TODO: find out how roblox avoids adding faces to dynamic heads
                            face.setParent(head)
                        //} else {
                        //    face.Destroy()
                        //}
                    }
                } else {
                    warn(false, `Face asset does not exist or is invalid`)
                }
                dataModel.Destroy()
            } else {
                return rbx
            }
        } else {
            const head = rig.FindFirstChild("Head")
            if (head) {
                const children = head.GetChildren()
                let foundDecal = false
                for (const child of children) {
                    if (child.className === "Decal" && child.GetChildren().length === 0) {
                        child.setProperty("Texture","rbxasset://textures/face.png")
                        foundDecal = true
                        break
                    }
                }
                if (!foundDecal) {
                    const decal = new Instance("Decal")
                    decal.setProperty("Texture","rbxasset://textures/face.png")
                    decal.setParent(head)
                }
            }
        }

        return undefined
    }

    /**
     * @returns undefined on success
     */
    private async _applySpawnEffect(humanoid: Instance): Promise<undefined | Response> {
        const rig = humanoid.parent
        if (!rig) {
            return undefined
        }

        const hrp = rig.FindFirstChild("HumanoidRootPart")
        if (!hrp) {
            return undefined
        }

        const id = this.instance.Prop("_SpawnEffect") as bigint

        if (id > 0) {
            const rbx = await API.Asset.GetRBX(`rbxassetid://${id}`, undefined)
            if (this.cancelApply) return undefined
            if (rbx instanceof RBX) {
                const dataModel = rbx.generateTree()
                const folder = dataModel.GetChildren()[0]
                if (folder && folder.className === "Folder") {
                    const oldSpawnEffect = hrp.FindFirstChild("SpawnEffect")
                    if (oldSpawnEffect) {
                        oldSpawnEffect.Destroy()
                    }

                    folder.setProperty("Name", "SpawnEffect")
                    folder.setParent(hrp)
                } else {
                    warn(false, `SpawnEffect asset does not exist or is invalid`)
                }
                dataModel.Destroy()
            } else {
                return rbx
            }
        } else {
            const oldSpawnEffect = hrp.FindFirstChild("SpawnEffect")
            if (oldSpawnEffect) {
                oldSpawnEffect.Destroy()
            }
        }

        return undefined
    }

    /**
     * @returns undefined on success
     */
    private async _applyGear(humanoid: Instance): Promise<undefined | Response> {
        if (!FLAGS.GEAR_ENABLED) return

        const rig = humanoid.parent
        if (!rig) {
            return undefined
        }

        const id = this.instance.Prop("_Gear") as bigint

        if (id > 0) {
            const rbx = await API.Asset.GetRBX(`rbxassetid://${id}`, undefined)
            if (this.cancelApply) return undefined
            if (rbx instanceof RBX) {
                const dataModel = rbx.generateTree()
                const tool = dataModel.GetChildren()[0]
                if (tool && tool.className === "Tool") {
                    const oldTool = rig.FindFirstChildOfClass("Tool")
                    if (oldTool) {
                        oldTool.Destroy()
                    }

                    //destroy all motor6ds (they could have circular references which crash the renderer)
                    if (!FLAGS.USE_ASSEMBLY) {
                        const handle = tool.FindFirstChild("Handle")
                        for (const child of tool.GetDescendants()) {
                            if (child.className === "Motor6D" || child.className === "Weld" || child.className === "ManualWeld") {
                                //child.Destroy()
                                
                                if (child.HasProperty("Part0") && child.HasProperty("Part1") && child.HasProperty("C0") && child.HasProperty("C1")
                                    && child.Prop("Part1") === handle
                                ) {
                                    const part0 = child.Prop("Part0") as Instance | undefined
                                    const part1 = child.Prop("Part1") as Instance | undefined
                                    const c0 = child.Prop("C0") as CFrame
                                    const c1 = child.Prop("C1") as CFrame

                                    child.setProperty("Part0", part1, true)
                                    child.setProperty("Part1", part0, true)
                                    child.setProperty("C0", c1, true)
                                    child.setProperty("C1", c0)
                                } else if (child.HasProperty("Part0") && child.Prop("Part0") === handle) {
                                    //thats ok!
                                } else {
                                    child.Destroy()
                                }

                                if (!child.destroyed && child.PropOrDefault("Part0", undefined) == undefined || child.PropOrDefault("Part1", undefined) === undefined) {
                                    child.Destroy()
                                }
                            }
                        }
                    }

                    tool.setParent(rig)
                } else {
                    warn(false, `Gear asset does not exist or is invalid`)
                }
                dataModel.Destroy()
            } else {
                return rbx
            }
        } else {
            const oldTool = rig.FindFirstChildOfClass("Tool")
            if (oldTool) {
                oldTool.Destroy()
            }
        }

        return undefined
    }

    private _inheritAccessoryReferences(originalW: HumanoidDescriptionWrapper) {
        for (const accessoryDesc of originalW.getAccessoryDescriptions()) {
            for (const newAccessoryDesc of this.getAccessoryDescriptions()) {
                if (accessoryDesc.Prop("AssetId") === newAccessoryDesc.Prop("AssetId")) {
                    if (accessoryDesc.Prop("Instance")) {
                        newAccessoryDesc.setProperty("Instance", accessoryDesc.Prop("Instance"))
                    }
                }
            }
        }
    }

    private _inheritMakeupReferences(originalW: HumanoidDescriptionWrapper) {
        for (const makeupDesc of originalW.getMakeupDescriptions()) {
            for (const newMakeupDesc of this.getMakeupDescriptions()) {
                if (makeupDesc.Prop("AssetId") === newMakeupDesc.Prop("AssetId")) {
                    if (makeupDesc.Prop("Instance")) {
                        newMakeupDesc.setProperty("Instance", makeupDesc.Prop("Instance"))
                    }
                }
            }
        }
    }

    /**
     * @returns undefined on success
     */
    private async _applyAccessories(humanoid: Instance, originalW?: HumanoidDescriptionWrapper, addedIds?: bigint[], removedIds?: bigint[]): Promise<undefined | Response> {
        if (!addedIds || !removedIds) {
            addedIds = this.getAccessoryIds()
            removedIds = []
        }

        const rig = humanoid.parent
        if (!rig) {
            return undefined
        }

        const avatarType = humanoid.Prop("RigType") === HumanoidRigType.R15 ? AvatarType.R15 : AvatarType.R6

        // remove old accessories
        if (!originalW) {
            for (const accessory of rig.GetChildren()) {
                if (accessory.className === "Accessory") {
                    accessory.Destroy()
                }
            }
        } else {
            const descs = originalW.getAccessoryDescriptions()
            for (const desc of descs) {
                const accessory = desc.Prop("Instance") as Instance | undefined
                if (accessory) {
                    if (removedIds.includes(desc.Prop("AssetId") as bigint)) {
                        accessory.Destroy()
                    }
                }
            }
        }

        const promises: Promise<undefined | Response>[] = []

        // add new accessories
        for (const id of addedIds) {
            let headers: undefined | HeadersInit = undefined
            if (avatarType === AvatarType.R15) {
                headers = {"Roblox-AssetFormat":"avatar_meshpart_accessory"}
            }

            promises.push(new Promise((resolve) => {
                API.Asset.GetRBX(`rbxassetid://${id}`, headers).then(rbx => {
                    if (this.cancelApply) resolve(undefined)
                    if (rbx instanceof RBX) {
                        const dataModel = rbx.generateTree()
                        const accessory = dataModel.GetChildren()[0]

                        if (accessory && accessory.className === "Accessory") {
                            let isLayered = false
                            const handle = accessory.FindFirstChild("Handle")
                            if (handle) {
                                isLayered = !!handle.FindFirstChildOfClass("WrapLayer")
                            }

                            if (!isLayered || avatarType === AvatarType.R15) {
                                accessory.setParent(rig)
                            }

                            const accessoryDesc = this.getAccessoryDescriptionWithId(id)
                            if (accessoryDesc) {
                                accessoryDesc.setProperty("Instance", accessory)
                            }
                        } else {
                            warn(false, `Accessory asset does not exist or is invalid`)
                        }
                        
                        dataModel.Destroy()
                        resolve(undefined)
                    } else {
                        resolve(rbx)
                    }
                })
            }))
        }

        const values = await Promise.all(promises)
        if (this.cancelApply) return undefined

        //update order for layered clothing
        if (avatarType === AvatarType.R15) {
            for (const accessory of rig.GetChildren()) {
                if (accessory.className === "Accessory") {
                    const handle = accessory.FindFirstChildOfClass("MeshPart")
                    if (handle) {
                        const wrapLayer = handle.FindFirstChildOfClass("WrapLayer")
                        if (wrapLayer) {
                            for (const accessoryDesc of this.getAccessoryDescriptions()) {
                                if (accessoryDesc.Prop("Instance") === accessory) {
                                    wrapLayer.setProperty("Order", accessoryDesc.Prop("Order"))
                                }
                            }
                        }
                    }
                }
            }
        }

        for (const value of values) {
            if (value) {
                return value
            }
        }

        return undefined
    }

    private async _applyMakeup(humanoid: Instance, originalW?: HumanoidDescriptionWrapper, addedIds?: bigint[], removedIds?: bigint[]): Promise<undefined | Response> {
        if (!addedIds || !removedIds) {
            addedIds = this.getMakeupIds()
            removedIds = []
        }

        const rig = humanoid.parent
        if (!rig) {
            return undefined
        }

        const head = rig.FindFirstChild("Head")
        if (!head) {
            return undefined
        }

        const avatarType = humanoid.Prop("RigType") === HumanoidRigType.R15 ? AvatarType.R15 : AvatarType.R6

        if (avatarType === AvatarType.R6) return undefined

        // remove old makeup
        if (!originalW) {
            for (const makeup of head.GetChildren()) {
                if (makeup.className === "Decal" && makeup.FindFirstChildOfClass("WrapTextureTransfer")) {
                    makeup.Destroy()
                }
            }
        } else {
            const descs = originalW.getMakeupDescriptions()
            for (const desc of descs) {
                const makeup = desc.Prop("Instance") as Instance | undefined
                if (makeup) {
                    if (removedIds.includes(desc.Prop("AssetId") as bigint)) {
                        makeup.Destroy()
                    }
                }
            }
        }

        const promises: Promise<undefined | Response>[] = []

        // add new makeup
        for (const id of addedIds) {
            promises.push(new Promise((resolve) => {
                API.Asset.GetRBX(`rbxassetid://${id}`).then(rbx => {
                    if (this.cancelApply) resolve(undefined)
                    if (rbx instanceof RBX) {
                        const dataModel = rbx.generateTree()
                        const makeup = dataModel.GetChildren()[0]

                        if (makeup && makeup.className === "Decal") {
                            const head = rig.FindFirstChild("Head")
                            if (head) {
                                makeup.setParent(head)
                            }

                            const makeupDesc = this.getMakeupDescriptionWithId(id)
                            if (makeupDesc) {
                                makeupDesc.setProperty("Instance", makeup)
                            }
                        } else {
                            warn(false, `Makeup asset does not exist or is invalid`)
                        }
                        
                        dataModel.Destroy()
                        resolve(undefined)
                    } else {
                        resolve(rbx)
                    }
                })
            }))
        }

        const values = await Promise.all(promises)
        if (this.cancelApply) return undefined

        for (const value of values) {
            if (value) {
                return value
            }
        }

        //update order for layered clothing
        if (head) {
            for (const decal of head.GetChildren()) {
                if (decal.className === "Decal" && decal.GetChildren().length > 0) {
                    for (const makeupDesc of this.getMakeupDescriptions()) {
                        if (makeupDesc.Prop("Instance") === decal) {
                            decal.setProperty("ZIndex", makeupDesc.Prop("Order"))
                        }
                    }
                }
            }
        }

        //console.log(head)

        return undefined
    }

    private async _loadDefaultAnimation(animationProp: AnimationProp, avatarType: AvatarType, animatorW: AnimatorWrapper, promises: Promise<undefined | Response>[]) {
        const animName = AnimationPropToName[animationProp]
        //get entry for prop and avatartype
        const animationSetEntries = avatarType === AvatarType.R15 ? animNamesR15[animName] : animNamesR6[animName]

        animatorW.data.animationSet[animName] = []

        if (animationSetEntries) { // for each subanim in entry
            for (const subAnim of animationSetEntries) {
                const subAnimId = BigInt(API.Misc.idFromStr(subAnim.id))

                animatorW.data.animationSet[animName].push(subAnim)

                //add subanim to set
                if (!animatorW.data.animationTracks.has(subAnimId)) { //load anim if not loaded
                    promises.push(new Promise((resolve) => {
                        animatorW.loadAnimation(subAnimId, true).then((result) => {
                            resolve(result instanceof Response ? result : undefined)
                        })
                    }))
                }
            }
        } else {
            warn(false, `No default found for animation ${animName}`)
        }
    }

    /**
     * @returns undefined on success
     */
    private async _applyAnimations(humanoid: Instance, toChange: AnimationProp[] = AllAnimations): Promise<undefined | Response> {
        const animator = humanoid.FindFirstChildOfClass("Animator")
        if (!animator) {
            throw new Error("Humanoid is missing an Animator")
        }

        const avatarType = humanoid.Prop("RigType") === HumanoidRigType.R15 ? AvatarType.R15 : AvatarType.R6

        const animatorW = new AnimatorWrapper(animator)

        const promises: Promise<undefined | Response>[] = []
        for (const animationProp of toChange) { //for every animation that should update
            //if a non-default animation
            if (this.instance.PropOrDefault(animationProp, 0n) as bigint > 0n && avatarType === AvatarType.R15) { //if not a default animation
                const id = this.instance.Prop(animationProp) as bigint
                promises.push(new Promise((resolve) => {
                    if (animationProp === "IdleAnimation") {
                        delete animatorW.data.animationSet["pose"]
                    }

                    animatorW.loadAvatarAnimation(id, false, true).then((result) => {
                        resolve(result)
                    })
                }))
            //if a default animation
            } else {
                this._loadDefaultAnimation(animationProp, avatarType, animatorW, promises)
                if (animationProp === "IdleAnimation" && !toChange.includes("pose")) this._loadDefaultAnimation("pose", avatarType, animatorW, promises)
            }
        }

        const values = await Promise.all(promises)
        if (this.cancelApply) return undefined
        for (const value of values) {
            if (value) {
                return value
            }
        }

        return undefined
    }

    /**
     * @returns undefined on success
     */
    private async _applyAll(humanoid: Instance): Promise<undefined | Response> {
        const promises: Promise<Response | undefined>[] = []

        promises.push(this._applyAccessories(humanoid))
        promises.push(this._applyClothing(humanoid))
        promises.push(this._applyBodyParts(humanoid))
        promises.push(this._applyFace(humanoid))
        promises.push(this._applyAnimations(humanoid))
        promises.push(this._applyMakeup(humanoid))
        promises.push(this._applyGear(humanoid))
        promises.push(this._applySpawnEffect(humanoid))
        
        const values = await Promise.all(promises)
        if (this.cancelApply) return undefined
        
        for (const value of values) {
            if (value) {
                return value
            }
        }
        
        this._applyBodyColors(humanoid)
        //scale should be last, right?
        this._applyScale(humanoid)
        this._applyScale(humanoid)

        return undefined
    }

    /**
     * @returns Instance on success
     */
    async applyDescription(humanoid: Instance): Promise<Instance | Response | undefined> {
        if (this.instance.parent?.className === "Humanoid") {
            throw new Error("This HumanoidDescription has already been applied! Create a new one instead")
        }

        const promises: Promise<undefined | Response>[] = []
        const results: (undefined | Response)[] = []

        const originalDescription = humanoid.FindFirstChildOfClass("HumanoidDescription")

        if (!originalDescription) {
            promises.push(this._applyAll(humanoid))
        } else {
            const originalDescriptionW = new HumanoidDescriptionWrapper(originalDescription)
            const [diffs, addedAccessories, removedAccessories, addedMakeup, removedMakeup] = this.compare(originalDescriptionW)
            
            const miniPromises: Promise<undefined | Response>[] = []

            //accessories
            this._inheritAccessoryReferences(originalDescriptionW)

            if (diffs.includes("accessory")) {
                miniPromises.push(this._applyAccessories(humanoid, originalDescriptionW, addedAccessories, removedAccessories))
            }

            //face
            if (diffs.includes("face")) {
                miniPromises.push(this._applyFace(humanoid))
            }

            //gear
            if (diffs.includes("gear")) {
                miniPromises.push(this._applyGear(humanoid))
            }

            //spawn effect
            if (diffs.includes("spawnEffect")) {
                miniPromises.push(this._applySpawnEffect(humanoid))
            }

            //clothing
            if (diffs.includes("clothing")) {
                const toChange: ClothingDiffType[] = []
                if (this.instance.Prop("Shirt") !== originalDescriptionW.instance.Prop("Shirt")) {
                    toChange.push("Shirt")
                }
                if (this.instance.Prop("Pants") !== originalDescriptionW.instance.Prop("Pants")) {
                    toChange.push("Pants")
                }
                if (this.instance.Prop("GraphicTShirt") !== originalDescriptionW.instance.Prop("GraphicTShirt")) {
                    toChange.push("GraphicTShirt")
                }

                miniPromises.push(this._applyClothing(humanoid, toChange))
            }

            //body parts
            if (diffs.includes("bodyPart")) {
                const toChange = []
                for (const bodyPart of AllBodyParts) {
                    if (this.getBodyPartId(bodyPart) !== originalDescriptionW.getBodyPartId(bodyPart) || this.getBodyPartHeadShape(bodyPart) !== originalDescriptionW.getBodyPartHeadShape(bodyPart)) {
                        toChange.push(bodyPart)
                    }
                }

                miniPromises.push(this._applyBodyParts(humanoid, toChange))
            }

            //animations
            const animator = humanoid.FindFirstChildOfClass("Animator")
            if (diffs.includes("animation") || !animator?.HasProperty("_HasLoadedAnimation") || !animator?.Prop("_HasLoadedAnimation")) {
                const toChange: AnimationProp[] = []

                for (const animationProp of AllAnimations) {
                    if (this.instance.Prop(animationProp) !== originalDescriptionW.instance.Prop(animationProp) || !animator?.HasProperty("_HasLoadedAnimation") || !animator?.Prop("_HasLoadedAnimation")) {
                        toChange.push(animationProp)
                    }
                }

                if (!animator?.HasProperty("_HasLoadedAnimation") || !animator?.Prop("_HasLoadedAnimation")) {
                    toChange.push("dance1")
                    toChange.push("dance2")
                    toChange.push("dance3")
                    toChange.push("toolnone")
                    if (this.instance.Prop("IdleAnimation") as bigint <= 0) toChange.push("pose")
                }

                miniPromises.push(this._applyAnimations(humanoid, toChange))
            }

            //makeup
            this._inheritMakeupReferences(originalDescriptionW)

            if (diffs.includes("makeup")) {
                miniPromises.push(this._applyMakeup(humanoid, originalDescriptionW, addedMakeup, removedMakeup))
            }

            const miniValues = await Promise.all(miniPromises)
            if (this.cancelApply) return undefined

            for (const value of miniValues) {
                if (value) {
                    return value
                }
            }

            //body color
            if (diffs.includes("bodyPart") || diffs.includes("bodyColor")) {
                this._applyBodyColors(humanoid)
            }

            //scale
            if (diffs.includes("scale") || diffs.includes("bodyPart") || diffs.includes("accessory")) {
                //only applying it once breaks stuff (I DONT KNOW WHY) TODO: FIX THIS
                this._applyScale(humanoid)
                this._applyScale(humanoid)
            }
        }

        const values = await Promise.all(promises)
        if (this.cancelApply) return undefined
        originalDescription?.Destroy()

        for (const value of values) {
            results.push(value)
        }

        for (const result of results) {
            if (result) {
                return result
            }
        }

        this.instance.setParent(humanoid)
        //console.log(humanoid.parent)
        /*if (humanoid.parent) {
            const modelWrapper = new ModelWrapper(humanoid.parent)
            console.log(modelWrapper.GetExtentsSize())
            console.log(modelWrapper.GetModelCFrame())
        }*/
        
        return this.instance
    }
}