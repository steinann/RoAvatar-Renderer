export const magic = "<roblox!"
export const xmlMagic = "<roblox "

//local enumItems = Enum.AccessoryType:GetEnumItems() local result = "" for i = 1,#enumItems do result = result.."\"".. enumItems[i].Name.. "\": ".. enumItems[i].Value.. ",\n" end print(result)

/**@category DataModelEnum */
export const RigLabel = {
    "Invalid": 0,
    "Root": 2,
    "LeftHip": 3,
    "LeftKnee": 4,
    "LeftAnkle": 5,
    "RightHip": 7,
    "RightKnee": 8,
    "RightAnkle": 9,
    "Waist": 11,
    "LeftShoulder": 12,
    "LeftElbow": 13,
    "LeftWrist": 14,
    "RightShoulder": 16,
    "RightElbow": 17,
    "RightWrist": 18,
    "Neck": 20,
    "Spine": 23,
    "Chest": 24,
    "HeadBase": 25,
    "LeftClavicle": 26,
    "RightClavicle": 27,
    "LeftToeBase": 28,
    "RightToeBase": 29,
    "Thumb1": 30,
    "Thumb2": 31,
    "Thumb3": 32,
    "Index1": 33,
    "Index2": 34,
    "Index3": 35,
    "Middle1": 36,
    "Middle2": 37,
    "Middle3": 38,
    "Ring1": 39,
    "Ring2": 40,
    "Ring3": 41,
    "Pinky1": 42,
    "Pinky2": 43,
    "Pinky3": 44,
}

/**@category DataModelEnum */
export const TextureMode = {
    "Stretch": 0,
    "Wrap": 1,
    "Static": 2,
}

/**@category DataModelEnum */
export const ResamplerMode = {
    "Default": 0,
    "Pixelated": 1,
}

/**@category DataModelEnum */
export const CameraType = {
    "Fixed": 0,
    "Attach": 1,
    "Watch": 2,
    "Track": 3,
    "Follow": 4,
    "Custom": 5,
    "Scriptable": 6,
    "Orbital": 7,
}

/**@category DataModelEnum */
export const ParticleFlipbookLayout = {
    "None": 0,
    "Grid2x2": 1,
    "Grid4x4": 2,
    "Grid8x8": 3,
    "Custom": 4,
}

/**@category DataModelEnum */
export const ParticleFlipbookMode = {
    "Loop": 0,
    "OneShot": 1,
    "PingPong": 2,
    "Random": 3,
}

/**@category DataModelEnum */
export const PartType = {
    "Ball": 0,
    "Block": 1,
    "Cylinder": 2,
    "Wedge": 3,
    "CornerWedge": 4,
}

/**@category DataModelEnum */
export const ParticleOrientation = {
    "FacingCamera": 0,
    "FacingCameraWorldUp": 1,
    "VelocityParallel": 2,
    "VelocityPerpendicular": 3,
}

/**@category DataModelEnum */
export const ParticleEmitterShapeInOut = {
    "Outward": 0,
    "Inward": 1,
    "InAndOut": 2,
}

/**@category DataModelEnum */
export const ParticleEmitterShape = {
    "Box": 0,
    "Sphere": 1,
    "Cylinder": 2,
    "Disc": 3,
}

/**@category DataModelEnum */
export const ParticleEmitterShapeStyle = {
    "Volume": 0,
    "Surface": 1,
}

/**@category DataModelEnum */
export const MakeupType = {
    "Face": 0,
    "Lip": 1,
    "Eye": 2,
}

export const AssetTypeToMakeupType = {
    "FaceMakeup": MakeupType.Face,
    "LipMakeup": MakeupType.Lip,
    "EyeMakeup": MakeupType.Eye,
}

/**@category DataModelEnum */
export const WrapLayerAutoSkin = {
    "Disabled": 0,
    "EnabledPreserve": 1,
    "EnabledOverride": 2,
}

/**@category DataModelEnum */
export const NormalId = {
    "Right": 0,
    "Top": 1,
    "Back": 2,
    "Left": 3,
    "Bottom": 4,
    "Front": 5,
}

/**@category DataModelEnum */
export const MeshType = {
    "Brick": 6,
    "Cylinder": 4,
    "FileMesh": 5,
    "Head": 0,
    "Sphere": 3,
    "Torso": 1,
    "Wedge": 2,
}

/**@category DataModelEnum */
export const AlphaMode = {
    "Overlay": 0,
    "Transparency": 1,
    "TintMask": 2,
}

/**@category DataModelEnum */
export const AccessoryType = { //THIS IS THE ENUM FROM ROBLOX STUDIO, NOT TO BE MISTAKEN WITH THE ACTUAL ASSET TYPE ID
    "Unknown": 0,
    "Hat": 1,
    "Hair": 2,
    "Face": 3,
    "Neck": 4,
    "Shoulder": 5,
    "Front": 6,
    "Back": 7,
    "Waist": 8,
    "TShirt": 9,
    "Shirt": 10,
    "Pants": 11,
    "Jacket": 12,
    "Sweater": 13,
    "Shorts": 14,
    "LeftShoe": 15,
    "RightShoe": 16,
    "DressSkirt": 17,
    "Eyebrow": 18,
    "Eyelash": 19,
}

/**@category DataModelEnum */
export const HumanoidRigType = {
    "R6": 0,
    "R15": 1,
}

export const AssetTypeToAccessoryType = {
    "Hat": AccessoryType.Hat,
    "HairAccessory": AccessoryType.Hair,
    "FaceAccessory": AccessoryType.Face,
    "NeckAccessory": AccessoryType.Neck,
    "ShoulderAccessory": AccessoryType.Shoulder,
    "FrontAccessory": AccessoryType.Front,
    "BackAccessory": AccessoryType.Back,
    "WaistAccessory": AccessoryType.Waist,
    "TShirtAccessory": AccessoryType.TShirt,
    "ShirtAccessory": AccessoryType.Shirt,
    "PantsAccessory": AccessoryType.Pants,
    "JacketAccessory": AccessoryType.Jacket,
    "SweaterAccessory": AccessoryType.Sweater,
    "ShortsAccessory": AccessoryType.Shorts,
    "LeftShoeAccessory": AccessoryType.LeftShoe,
    "RightShoeAccessory": AccessoryType.RightShoe,
    "DressSkirtAccessory": AccessoryType.DressSkirt,
    "EyebrowAccessory": AccessoryType.Eyebrow,
    "EyelashAccessory": AccessoryType.Eyelash,
}

export const NeverLayeredAccessoryTypes = [
    AccessoryType.Hat,
    AccessoryType.Face,
    AccessoryType.Neck,
    AccessoryType.Shoulder,
    AccessoryType.Front,
    AccessoryType.Back,
    AccessoryType.Waist,
]

/**@category DataModelEnum */
export const BodyPart = {
    "Head": 0,
    "Torso": 1,
    "LeftArm": 2,
    "RightArm": 3,
    "LeftLeg": 4,
    "RightLeg": 5,
}

export const AllBodyParts = Object.values(BodyPart)

export const BodyPartNameToEnum: {[K in string]: number} = {
    "Head": BodyPart.Head,
    "Torso": BodyPart.Torso,
    "Left Arm": BodyPart.LeftArm,
    "Right Arm": BodyPart.RightArm,
    "Left Leg": BodyPart.LeftLeg,
    "Right Leg": BodyPart.RightLeg,

    //R15
    "LeftUpperArm": BodyPart.LeftArm,
    "LeftLowerArm": BodyPart.LeftArm,
    "LeftHand": BodyPart.LeftArm,

    "RightUpperArm": BodyPart.RightArm,
    "RightLowerArm": BodyPart.RightArm,
    "RightHand": BodyPart.RightArm,

    "LeftUpperLeg": BodyPart.LeftLeg,
    "LeftLowerLeg": BodyPart.LeftLeg,
    "LeftFoot": BodyPart.LeftLeg,

    "RightUpperLeg": BodyPart.RightLeg,
    "RightLowerLeg": BodyPart.RightLeg,
    "RightFoot": BodyPart.RightLeg,

    "UpperTorso": BodyPart.Torso,
    "LowerTorso": BodyPart.Torso,
}

export const R6BodyPartNames = ["Head", "Torso", "Left Arm", "Right Arm", "Left Leg", "Right Leg"]
export const R15BodyPartNames = [
    "Head",
    "UpperTorso", "LowerTorso",
    "LeftUpperArm", "LeftLowerArm", "LeftHand",
    "RightUpperArm", "RightLowerArm", "RightHand",
    "LeftUpperLeg", "LeftLowerLeg", "LeftFoot",
    "RightUpperLeg", "RightLowerLeg", "RightFoot"
]

export const BodyPartEnumToNames: {[K in number]: string[]} = {
    [BodyPart.Head]: ["Head"],
    [BodyPart.Torso]: ["Torso", "UpperTorso", "LowerTorso"],
    [BodyPart.LeftArm]: ["Left Arm", "LeftUpperArm", "LeftLowerArm", "LeftHand"],
    [BodyPart.RightArm]: ["Right Arm", "RightUpperArm", "RightLowerArm", "RightHand"],
    [BodyPart.LeftLeg]: ["Left Leg", "LeftUpperLeg", "LeftLowerLeg", "LeftFoot"],
    [BodyPart.RightLeg]: ["Right Leg", "RightUpperLeg", "RightLowerLeg", "RightFoot"]
}

export type AnimationProp = "ClimbAnimation" | "FallAnimation" | "IdleAnimation" | "JumpAnimation" | "MoodAnimation" | "RunAnimation" | "SwimAnimation" | "WalkAnimation" | "dance1" | "dance2" | "dance3" | "toolnone" | "pose"
export const AllAnimations: AnimationProp[] = [
    "ClimbAnimation",
    "FallAnimation",
    "IdleAnimation",
    "JumpAnimation",
    "MoodAnimation",
    "RunAnimation",
    "SwimAnimation",
    "WalkAnimation",
]

export const AnimationPropToName: {[K in AnimationProp]: string} = {
    "ClimbAnimation": "climb",
    "FallAnimation": "fall",
    "IdleAnimation": "idle",
    "JumpAnimation": "jump",
    "MoodAnimation": "mood",
    "RunAnimation": "run",
    "SwimAnimation": "swim",
    "WalkAnimation": "walk",
    "dance1": "dance1",
    "dance2": "dance2",
    "dance3": "dance3",
    "toolnone": "toolnone",
    "pose": "pose",
}

/**
 * @deprecated
 */
export const DefaultAnimations: {[K in AnimationProp]: [string,[string,bigint][]]} = {
    "ClimbAnimation": ["climb",[["ClimbAnim",507765644n]]],
    "FallAnimation": ["fall",[["FallAnim",507767968n]]],
    "IdleAnimation": ["idle",[["Animation1",507766388n],["Animation2",507766666n]]],
    "JumpAnimation": ["jump",[["JumpAnim",507765000n]]],
    "MoodAnimation": ["mood",[["Animation1",7715096377n]]],
    "RunAnimation": ["run",[["RunAnim",913376220n]]],
    "SwimAnimation": ["swim",[["Swim",913384386n]]],
    "WalkAnimation": ["walk",[["WalkAnim",913402848n]]],

    //sourced from the last id in their tables
    "dance1": ["dance1",[["2",507772104n]]],
    "dance2": ["dance2",[["2",507776879n]]],
    "dance3": ["dance3",[["2",507777623n]]],

    "toolnone": ["toolnone",[["ToolNoneAnim", 507768375n]]],
    "pose": ["pose", [["pose", 11600209531n]]]
}

/**
 * @deprecated
 */
export const DefaultAnimationsR6: typeof DefaultAnimations = {
    "ClimbAnimation": ["climb",[["ClimbAnim",180436334n]]],
    "FallAnimation": ["fall",[["FallAnim",180436148n]]],
    "IdleAnimation": ["idle",[["Animation1",180435571n],["Animation2",180435792n]]],
    "JumpAnimation": ["jump",[["JumpAnim",125750702n]]],
    "MoodAnimation": ["mood",[]],
    "RunAnimation": ["run",[["RunAnim",180426354n]]],
    "SwimAnimation": ["swim",[]],
    "WalkAnimation": ["walk",[["WalkAnim",180426354n]]],

    //sourced from the last id in their tables
    "dance1": ["dance1",[["2",182491065n]]],
    "dance2": ["dance2",[["2",182491277n]]],
    "dance3": ["dance3",[["2",182491423n]]],

    "toolnone": ["toolnone",[["ToolNoneAnim", 182393478n]]],
    "pose": ["pose", []],
}

export type AnimationSetEntry = {id: string, weight: number, isEmote?: boolean}
export type AnimationSet = {[K in string]: AnimationSetEntry[]}

export const animNamesR6: AnimationSet = {
    idle: [
        { id: "http://www.roblox.com/asset/?id=180435571", weight: 9 },
        { id: "http://www.roblox.com/asset/?id=180435792", weight: 1 }
    ],
    walk: [
        { id: "http://www.roblox.com/asset/?id=180426354", weight: 10 }
    ],
    /*run: [
        { id: "run.xml", weight: 10 }
    ],*/
    jump: [
        { id: "http://www.roblox.com/asset/?id=125750702", weight: 10 }
    ],
    fall: [
        { id: "http://www.roblox.com/asset/?id=180436148", weight: 10 }
    ],
    climb: [
        { id: "http://www.roblox.com/asset/?id=180436334", weight: 10 }
    ],
    sit: [
        { id: "http://www.roblox.com/asset/?id=178130996", weight: 10 }
    ],
    toolnone: [
        { id: "http://www.roblox.com/asset/?id=182393478", weight: 10 }
    ],
    toolslash: [
        { id: "http://www.roblox.com/asset/?id=129967390", weight: 10 },
//        { id: "slash.xml", weight: 10 }
    ],
    toollunge: [
        { id: "http://www.roblox.com/asset/?id=129967478", weight: 10 }
    ],
    /*wave: [
        { id: "http://www.roblox.com/asset/?id=128777973", weight: 10 }
    ],
    point: [
        { id: "http://www.roblox.com/asset/?id=128853357", weight: 10 }
    ],*/
    dance1: [
        { id: "http://www.roblox.com/asset/?id=182435998", weight: 10 },
        { id: "http://www.roblox.com/asset/?id=182491037", weight: 10 },
        { id: "http://www.roblox.com/asset/?id=182491065", weight: 10 }
    ],
    dance2: [
        { id: "http://www.roblox.com/asset/?id=182436842", weight: 10 },
        { id: "http://www.roblox.com/asset/?id=182491248", weight: 10 },
        { id: "http://www.roblox.com/asset/?id=182491277", weight: 10 }
    ],
    dance3: [
        { id: "http://www.roblox.com/asset/?id=182436935", weight: 10 },
        { id: "http://www.roblox.com/asset/?id=182491368", weight: 10 },
        { id: "http://www.roblox.com/asset/?id=182491423", weight: 10 }
    ],
    /*laugh: [
        { id: "http://www.roblox.com/asset/?id=129423131", weight: 10 }
    ],
    cheer: [
        { id: "http://www.roblox.com/asset/?id=129423030", weight: 10 }
    ],*/
}

export const animNamesR15: AnimationSet = {
    idle: [
        { id: "http://www.roblox.com/asset/?id=507766666", weight: 1 },
        { id: "http://www.roblox.com/asset/?id=507766388", weight: 9 }
    ],
    walk: [
        { id: "http://www.roblox.com/asset/?id=913402848", weight: 10 }
    ],
    run: [
        { id: "http://www.roblox.com/asset/?id=913376220", weight: 10 }
    ],
    swim: [
        { id: "http://www.roblox.com/asset/?id=913384386", weight: 10 }
    ],
    swimidle: [
        { id: "http://www.roblox.com/asset/?id=913389285", weight: 10 }
    ],
    jump: [
        { id: "http://www.roblox.com/asset/?id=507765000", weight: 10 }
    ],
    fall: [
        { id: "http://www.roblox.com/asset/?id=507767968", weight: 10 }
    ],
    climb: [
        { id: "http://www.roblox.com/asset/?id=507765644", weight: 10 }
    ],
    sit: [
        { id: "http://www.roblox.com/asset/?id=2506281703", weight: 10 }
    ],
    toolnone: [
        { id: "http://www.roblox.com/asset/?id=507768375", weight: 10 }
    ],
    toolslash: [
        { id: "http://www.roblox.com/asset/?id=522635514", weight: 10 }
    ],
    toollunge: [
        { id: "http://www.roblox.com/asset/?id=522638767", weight: 10 }
    ],
    mood: [
        { id: "http://www.roblox.com/asset/?id=14366558676", weight: 10 }
    ],
    pose: [
        { id: "http://www.roblox.com/asset/?id=11600209531", weight: 10}
    ]
    /*wave: [
        { id: "http://www.roblox.com/asset/?id=507770239", weight: 10 }
    ],
    point: [
        { id: "http://www.roblox.com/asset/?id=507770453", weight: 10 }
    ],
    dance: [
        { id: "http://www.roblox.com/asset/?id=507771019", weight: 10 },
        { id: "http://www.roblox.com/asset/?id=507771955", weight: 10 },
        { id: "http://www.roblox.com/asset/?id=507772104", weight: 10 }
    ],
    dance2: [
        { id: "http://www.roblox.com/asset/?id=507776043", weight: 10 },
        { id: "http://www.roblox.com/asset/?id=507776720", weight: 10 },
        { id: "http://www.roblox.com/asset/?id=507776879", weight: 10 }
    ],
    dance3: [
        { id: "http://www.roblox.com/asset/?id=507777268", weight: 10 },
        { id: "http://www.roblox.com/asset/?id=507777451", weight: 10 },
        { id: "http://www.roblox.com/asset/?id=507777623", weight: 10 }
    ],
    laugh: [
        { id: "http://www.roblox.com/asset/?id=507770818", weight: 10 }
    ],
    cheer: [
        { id: "http://www.roblox.com/asset/?id=507770677", weight: 10 }
    ],*/
}

export const DataType = {
    "String": 0x01,
    "Bool": 0x02,
    "Int32": 0x03,
    "Float32": 0x04,
    "Float64": 0x05,
    "UDim": 0x06,
    "UDim2": 0x07,
    "Ray": 0x08,
    "Faces": 0x09, //NOT IMPLEMENTED
    "Axes": 0x0a, //NOT IMPLEMENTED
    "BrickColor": 0x0b,
    "Color3": 0x0c,
    "Vector2": 0x0d,
    "Vector3": 0x0e,
    "CFrame": 0x10,
    "Enum": 0x12,
    "Referent": 0x13,

    "NumberSequence": 0x15,
    "ColorSequence": 0x16,

    "NumberRange": 0x17,

    "Color3uint8": 0x1a,
    "Int64": 0x1b,
    "SharedString": 0x1c,
    "Bytecode": 0x1d,

    "Capabilites": 0x21, //NOT IMPLEMENTED
    "Content": 0x22,

    "NonSerializable": 9999 //not a real type
}

export const PropertyTypeInfo = {
    "Pants": {
        "PantsTemplate": "String",
        "Name": "String",
        "archiveable": "Bool"
    },
    "Shirt": {
        "ShirtTemplate": "String",
        "Name": "String",
        "archiveable": "Bool"
    },
    "ShirtGraphic": {
        "Graphic": "String",
        "Name": "String",
        "archiveable": "Bool"
    }
}

export const FaceControlNames = [
    "Corrugator",
    "LeftBrowLowerer", "LeftInnerBrowRaiser", "LeftNoseWrinkler", "LeftOuterBrowRaiser",
    "RightBrowLowerer", "RightInnerBrowRaiser", "RightNoseWrinkler", "RightOuterBrowRaiser",
    "EyesLookDown", "EyesLookLeft", "EyesLookRight", "EyesLookUp",
    "LeftCheekRaiser", "LeftEyeClosed", "LeftEyeUpperLidRaiser",
    "RightCheekRaiser", "RightEyeClosed", "RightEyeUpperLidRaiser",
    "JawDrop",  "JawLeft", "JawRight",
    "ChinRaiser", "ChinRaiserUpperLip", "FlatPucker", "Funneler",
    "LeftCheekPuff", "LeftDimpler", "LeftLipCornerDown", "LeftLipCornerPuller", "LeftLipStretcher", "LeftLowerLipDepressor", "LeftUpperLipRaiser",
    "LipPresser", "LipsTogether", "LowerLipSuck", "MouthLeft", "MouthRight", "Pucker",
    "RightCheekPuff", "RightDimpler", "RightLipCornerDown", "RightLipCornerPuller", "RightLipStretcher", "RightLowerLipDepressor", "RightUpperLipRaiser",
    "UpperLipSuck",
    "TongueDown", "TongueOut", "TongueUp"
]

export const AbbreviationToFaceControlProperty: {[K in string]: string} = {
    "c_COR": "Corrugator",
    "c_CR": "ChinRaiser",
    "c_CRUL": "ChinRaiserUpperLip",
    "c_ELD": "EyesLookDown",
    "c_ELL": "EyesLookLeft",
    "c_ELR": "EyesLookRight",
    "c_ELU": "EyesLookUp",
    "c_FN": "Funneler",
    "c_FP": "FlatPucker",
    "c_JD": "JawDrop",
    "c_JL": "JawLeft",
    "c_JR": "JawRight",
    "c_LLS": "LowerLipSuck",
    "c_LP": "LipPresser",
    "c_LPT": "LipsTogether",
    "c_ML": "MouthLeft",
    "c_MR": "MouthRight",
    "c_PK": "Pucker",
    "c_TD": "TongueDown",
    "c_TO": "TongueOut",
    "c_TU": "TongueUp",
    "c_ULS": "UpperLipSuck",
    "l_BL": "LeftBrowLowerer",
    "l_CHP": "LeftCheekPuff",
    "l_CHR": "LeftCheekRaiser",
    "l_DM": "LeftDimpler",
    "l_EC": "LeftEyeClosed",
    "l_EULR": "LeftEyeUpperLidRaiser",
    "l_IBR": "LeftInnerBrowRaiser",
    "l_LCD": "LeftLipCornerDown",
    "l_LCP": "LeftLipCornerPuller",
    "l_LLD": "LeftLowerLipDepressor",
    "l_LS": "LeftLipStretcher",
    "l_NW": "LeftNoseWrinkler",
    "l_OBR": "LeftOuterBrowRaiser",
    "l_ULR": "LeftUpperLipRaiser",
    "r_BL": "RightBrowLowerer",
    "r_CHP": "RightCheekPuff",
    "r_CHR": "RightCheekRaiser",
    "r_DM": "RightDimpler",
    "r_EC": "RightEyeClosed",
    "r_EULR": "RightEyeUpperLidRaiser",
    "r_IBR": "RightInnerBrowRaiser",
    "r_LCD": "RightLipCornerDown",
    "r_LCP": "RightLipCornerPuller",
    "r_LLD": "RightLowerLipDepressor",
    "r_LS": "RightLipStretcher",
    "r_NW": "RightNoseWrinkler",
    "r_OBR": "RightOuterBrowRaiser",
    "r_ULR": "RightUpperLipRaiser",
}

export const AbbreviationToFaceControlPropertyMap = new Map()
for (const key of Object.keys(AbbreviationToFaceControlProperty)) {
    AbbreviationToFaceControlPropertyMap.set(key, AbbreviationToFaceControlProperty[key])
}

export const StringBufferProperties = [
    "ValuesAndTimes",
    "label",
    "name",
    "parent",
    "preTransform",
    "transform",
    "postTransform",
    "AttributesSerialize",
    "Tags"
]