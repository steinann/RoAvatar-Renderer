import * as THREE from 'three'
import { AlphaMode, BodyPart, BodyPartNameToEnum, HumanoidRigType, MeshType, NormalId, ResamplerMode } from "../../rblx/constant"
import { Color3, Color3uint8, Content, isAffectedByHumanoid, type Instance } from "../../rblx/rbx"
import { AvatarType } from '../../avatar/constant'
import { API } from '../../api'
import { TextureComposer } from './../textureComposer'
import { Shader_TextureComposer_Flat } from './../shaders/textureComposer-flat'
import { Shader_TextureComposer_FullscreenQuad } from './../shaders/textureComposer-fullscreenquad'
import { Shader_TextureComposer_FullscreenQuad_Color } from './../shaders/textureComposer-fullscreenquad-color'
import { RBXRenderer } from './../renderer'
import { Shader_TextureComposer_Flat_Color } from './../shaders/textureComposer-flat-color'
import { fileMeshToTHREEGeometry, type MeshDesc } from './meshDesc'
import { FileMesh } from '../../mesh/mesh'
import { Shader_TextureComposer_Decal } from './../shaders/textureComposer-decal'
import { Shader_TextureComposer_Gamma } from './../shaders/textureComposer-gamma'
import { lerp, rad } from '../../misc/misc'
import { FLAGS } from '../../misc/flags'
import { warn } from '../../misc/logger'
import { finishManagedTexture, getManagedTexture, type TextureParams } from '../textureManager'
import { DisposableDesc } from '../renderDesc'

async function renderBodyPartClothingR15(limbId: number, texture: THREE.Texture) {
    let instruction: THREE.Mesh

    //limbs
    if (limbId !== BodyPart.Torso) {
        const isLeft = limbId === BodyPart.LeftArm || limbId === BodyPart.LeftLeg

        instruction = await TextureComposer.simpleMesh(
            isLeft ? "R15CompositLeftArmBase" : "R15CompositRightArmBase",
            Shader_TextureComposer_Flat,
            {
                uTexture: {value: texture}
            }
        )
    } else { //torso
        instruction = await TextureComposer.simpleMesh(
            "R15CompositTorsoBase",
            Shader_TextureComposer_Flat,
            {
                uTexture: {value: texture}
            }
        )
    }

    return instruction
}

async function renderBodyPartClothingR6(texture: THREE.Texture, clothingType: "shirt" | "pants" | "tshirt") {
    let instruction: THREE.Mesh

    switch (clothingType) {
        case "pants":
            instruction = await TextureComposer.simpleMesh(
                "CompositPantsTemplate",
                Shader_TextureComposer_Flat,
                {uTexture: {value: texture}}
            )
            break
        case "shirt":
            instruction = await TextureComposer.simpleMesh(
                "CompositShirtTemplate",
                Shader_TextureComposer_Flat,
                {uTexture: {value: texture}}
            )
            break
        case "tshirt":
            instruction = await TextureComposer.simpleMesh(
                "CompositTShirt",
                Shader_TextureComposer_Flat,
                {uTexture: {value: texture}}
            )
            break
    }

    return instruction
}

function mapImg(ctx: CanvasRenderingContext2D, img: HTMLImageElement | HTMLCanvasElement, sX: number, sY: number, sW: number, sH: number, oX: number, oY: number, oW: number, oH: number, rotation: number = 0) {
    ctx.save()
    ctx.translate(oX,oY)
    ctx.rotate(rad(rotation))
    ctx.translate(-oX,-oY)

    //ctx.drawImage(img, sX, sY, sW, sH, oX - 2, oY - 2, oW + 4, oH + 4)
    ctx.drawImage(img, sX, sY, sW, sH, oX, oY, oW, oH)

    ctx.restore()
}

//applies transparency mask to image
function fastMask(mask: HTMLImageElement, image: HTMLImageElement) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error("Canvas context missing")
    }

    canvas.width = mask.width
    canvas.height = mask.height
    ctx.drawImage(mask, 0, 0, mask.width, mask.height)
    ctx.globalCompositeOperation = "source-in"
    ctx.drawImage(image, 0, 0, mask.width, mask.height)

    return canvas
}

export function imageDataToCanvas(data: Uint8Array, width: number, height: number, fixAlpha: boolean = false) {
    const offscreenCanvas = new OffscreenCanvas(width, height)
    const offscreenCtx = offscreenCanvas.getContext("2d")

    const canvas = document.createElement("canvas")
    const ctx = canvas.getContext("2d")

    canvas.width = width
    canvas.height = height

    if (!ctx || !offscreenCtx) {
        throw new Error("Failed to get CanvasContext")
    }

    const u8Data = new Uint8ClampedArray(data.buffer)

    if (fixAlpha) {
        for (let i = 0; i < u8Data.length/4; i++) {
            const r = u8Data[i*4 + 0]
            const g = u8Data[i*4 + 1]
            const b = u8Data[i*4 + 2]
            const a = u8Data[i*4 + 3] //we assume this is the blend factor

            const brightness = ((0.299 * r) + (0.587 * g) + (0.114 * b))

            const newA = Math.max(brightness, a) / 255

            //we lerp between correction of color (assuming the color is additive) and color (assuming it is normal)
            const lerpFactor = 1 - (1 - newA) * (1 - newA) * (1 - newA) * (1 - newA) //this makes the water droplets look good

            u8Data[i*4 + 0] = lerp(r / newA, r, lerpFactor)
            u8Data[i*4 + 1] = lerp(g / newA, g, lerpFactor)
            u8Data[i*4 + 2] = lerp(b / newA, b, lerpFactor)
            
            u8Data[i*4 + 3] = newA * 255
        }
    }

    const imgData = new ImageData(u8Data as ImageDataArray, width, height)
    offscreenCtx.putImageData(imgData, 0, 0)

    ctx.translate(0, height)
    ctx.scale(1, -1)
    ctx.drawImage(offscreenCanvas, 0, 0)

    return canvas
}

function imageDataToCanvasTexture(data: Uint8Array, width: number, height: number) {
    return new THREE.CanvasTexture(imageDataToCanvas(data, width, height))
}

class ColorLayer {
    color: Color3
    bodyPart?: number
    textureType?: TextureType

    constructor(color: Color3, bodyPart?: number, textureType: TextureType = "color") {
        this.color = color
        this.bodyPart = bodyPart
        this.textureType = textureType
    }

    isSame(other: MaterialLayer) {
        if (other instanceof TextureLayer) {
            return false
        }

        return Math.round(this.color.R * 255) === Math.round(other.color.R * 255) &&
                Math.round(this.color.G * 255) === Math.round(other.color.G * 255) &&
                Math.round(this.color.B * 255) === Math.round(other.color.B * 255) &&
                this.bodyPart === other.bodyPart
    }
}

type TextureLayerUV = "Normal" | "Decal" | "Shirt" | "Pants" | "TShirt"
type TextureType = "color" | "normal" | "roughness" | "metalness" | "emissive"
class TextureLayer {
    uvType: TextureLayerUV = "Normal"
    face?: number //NormalId enum for Decals

    color?: string
    normal?: string
    roughness?: string
    metalness?: string
    emissive?: string

    isSame(other: MaterialLayer) {
        if (other instanceof ColorLayer) {
            return false
        }

        return this.uvType === other.uvType &&
                this.face === other.face &&
                this.color === other.color &&
                this.normal === other.normal &&
                this.roughness === other.roughness &&
                this.metalness === other.metalness &&
                this.emissive === other.emissive
    }
}

type MaterialLayer = ColorLayer | TextureLayer

/**
 * Child of a RenderableDesc
 * Used to describe materials
 */
export class MaterialDesc extends DisposableDesc {
    layers: MaterialLayer[] = []

    isDecal: boolean = false

    canHaveMipmaps: boolean = true
    transparent: boolean = false
    transparency: number = 0
    doubleSided: boolean = false
    visible: boolean = true
    resampleMode: number = ResamplerMode.Default

    emissiveStrength: number = 1
    emissiveTint: Color3 = new Color3(1,1,1)

    bodyPart?: number //should only be accounted for if uvType != Normal in TextureLayer
    avatarType?: AvatarType

    dirty: boolean = false

    //result
    createdTextures?: THREE.Texture[] = []
    noTextureTransparency: boolean = false
    result?: THREE.Material
    resultRenderTarget?: THREE.WebGLRenderTarget

    isSame(other: MaterialDesc) {
        if (this.dirty || other.dirty) return false

        const propertiesSame =  this.isDecal === other.isDecal &&
                                this.transparent === other.transparent &&
                                Math.round(this.transparency * 100) === Math.round(other.transparency * 100) &&
                                this.doubleSided === other.doubleSided &&
                                this.visible === other.visible &&
                                this.canHaveMipmaps === other.canHaveMipmaps &&
                                this.resampleMode === other.resampleMode
        
        let layersSame = true
        if (this.layers.length !== other.layers.length) {
            layersSame = false
        } else {
            for (let i = 0; i < this.layers.length; i++) {
                const thisLayer = this.layers[i]
                const otherLayer = other.layers[i]

                layersSame = layersSame && thisLayer.isSame(otherLayer)
            }
        }

        return propertiesSame && layersSame
    }

    needsRegeneration(newDesc: MaterialDesc) {
        if (this.dirty || newDesc.dirty) return true

        const propertiesSame =  this.isDecal === newDesc.isDecal &&
                                this.doubleSided === newDesc.doubleSided &&
                                this.canHaveMipmaps === newDesc.canHaveMipmaps &&
                                this.resampleMode === newDesc.resampleMode
        
        let layersSame = true
        if (this.layers.length !== newDesc.layers.length) {
            layersSame = false
        } else {
            for (let i = 0; i < this.layers.length; i++) {
                const thisLayer = this.layers[i]
                const otherLayer = newDesc.layers[i]

                layersSame = layersSame && thisLayer.isSame(otherLayer)
            }
        }

        return (!propertiesSame || !layersSame) && newDesc.visible
    }

    getTexturesOfType(textureType: TextureType) {
        const urls: string[] = []
        for (const layer of this.layers) {
            if (layer instanceof TextureLayer) {
                const layerURL = layer[textureType]
                if (layerURL) {
                    urls.push(layerURL)
                }
            }
        }

        return urls
    }

    async loadTextures(textureType: TextureType): Promise<Map<string,HTMLImageElement>> {
        const textures = new Map<string,HTMLImageElement>()
        const promises: Promise<HTMLImageElement | undefined>[] = []
        const urls: string[] = []

        for (const layer of this.layers) {
            if (layer instanceof TextureLayer) {
                const layerURL = layer[textureType]
                if (layerURL) {
                    urls.push(layerURL)
                    promises.push(API.Generic.LoadImage(layerURL))
                }
            }
        }

        const values = await Promise.all(promises)
        for (let i = 0; i < values.length; i++) {
            const value = values[i]
            const url = urls[i]

            if (value) {
                textures.set(url, value)
            }
        }

        return textures
    }

    /**Call finishManagedTextures when they are no longer needed */
    async loadManagedTextures(textureType: TextureType): Promise<Map<string,THREE.Texture>> {
        const textures = new Map<string,THREE.Texture>()
        const promises: Promise<THREE.Texture | undefined>[] = []
        const urls: string[] = []

        for (const layer of this.layers) {
            if (layer instanceof TextureLayer) {
                const layerURL = layer[textureType]
                if (layerURL) {
                    urls.push(layerURL)
                    promises.push(getManagedTexture(layerURL, {colorSpace: textureType === "color" ? THREE.LinearSRGBColorSpace : THREE.NoColorSpace}))
                }
            }
        }

        const values = await Promise.all(promises)
        for (let i = 0; i < values.length; i++) {
            const value = values[i]
            const url = urls[i]

            if (value) {
                textures.set(url, value)
            }
        }

        return textures
    }

    finishManagedTextures(textureType: TextureType) {
        for (const layer of this.layers) {
            if (layer instanceof TextureLayer) {
                const layerURL = layer[textureType]
                if (layerURL) {
                    finishManagedTexture(layerURL, {colorSpace: textureType === "color" ? THREE.LinearSRGBColorSpace : THREE.NoColorSpace})
                }
            }
        }
    }

    /**
     * Uses three js rendertargets for composing textures, has issues with transparency due to a bug with three js
     */
    async compileTexture_FullCompose(textureType: TextureType, meshDesc: MeshDesc): Promise<[THREE.Texture, boolean] | undefined> {
        const layerTextures = await this.loadManagedTextures(textureType) //not added to the DisposableDesc since they shouldnt live for the entire MaterialDesc lifetime

        let width = 2
        let height = 2
        let camWidth = 2
        let camHeight = 2

        if (this.avatarType && this.bodyPart !== BodyPart.Head) {
            if (this.avatarType === AvatarType.R15) {
                if (this.bodyPart === BodyPart.Torso) {
                    width = 388
                    height = 272
                    camWidth = 388
                    camHeight = 272
                } else {
                    width = 264
                    camWidth = 264
                    height = 284
                    camHeight = 284
                }
            } else if (this.avatarType === AvatarType.R6) {
                width = 1024
                height = 512
                camWidth = 1024
                camHeight = 512
            }
        } else {
            let imgWidth = 2
            let imgHeight = 2
            for (const [, img] of layerTextures) {
                imgWidth = Math.max(imgWidth, img.width)
                imgHeight = Math.max(imgHeight, img.height)
            }
            width = imgWidth
            height = imgHeight
            camWidth = imgWidth
            camHeight = imgHeight
        }

        const composeInsts: THREE.Mesh[] = []

        let noMipmaps = false
        let hasColorLayer = false

        if (!this.canHaveMipmaps) noMipmaps = true

        for (const layer of this.layers) {
            if (layer instanceof TextureLayer && layer[textureType]) {
                const layerTexture = layerTextures.get(layer[textureType])
                if (!layerTexture) continue

                switch (layer.uvType) {
                    case "Normal":
                        composeInsts.push(await TextureComposer.simpleMesh(
                            "CompositQuad",
                            Shader_TextureComposer_FullscreenQuad,
                            {
                                uTexture: {value: layerTexture},
                                uOffset: {value: new THREE.Vector2(0, 0)},
                                uSize: {value: new THREE.Vector2(1, 1)}
                            }
                        ))
                        break
                    case "Pants":
                        noMipmaps = true
                        if (!this.bodyPart) break
                        if (this.avatarType === AvatarType.R15) {
                            if (this.bodyPart !== BodyPart.LeftArm && this.bodyPart !== BodyPart.RightArm) {
                                composeInsts.push(await renderBodyPartClothingR15(this.bodyPart, layerTexture))
                            }
                        } else {
                            composeInsts.push(await renderBodyPartClothingR6(layerTexture, "pants"))
                        }
                        break
                    case "Shirt":
                        noMipmaps = true
                        if (!this.bodyPart) break
                        if (this.avatarType === AvatarType.R15) {
                            if (this.bodyPart !== BodyPart.LeftLeg && this.bodyPart !== BodyPart.RightLeg) {
                                composeInsts.push(await renderBodyPartClothingR15(this.bodyPart, layerTexture))
                            }
                        } else {
                            composeInsts.push(await renderBodyPartClothingR6(layerTexture, "shirt"))
                        }
                        break
                    case "TShirt":
                        noMipmaps = true
                        if (!this.bodyPart) break
                        if (this.avatarType === AvatarType.R15 && this.bodyPart === BodyPart.Torso) {
                            composeInsts.push(await TextureComposer.simpleMesh(
                                "CompositQuad",
                                Shader_TextureComposer_FullscreenQuad,
                                {
                                    uTexture: {value: layerTexture},
                                    uOffset: {value: new THREE.Vector2(2 / camWidth, 70 / camHeight)},
                                    uSize: {value: new THREE.Vector2(128 / camWidth, 128 / camHeight)}
                                }
                            ))
                        } else if (this.avatarType === AvatarType.R6) {
                            composeInsts.push(await renderBodyPartClothingR6(layerTexture, "tshirt"))
                        }
                        break
                    case "Decal":
                        {
                            const result = await meshDesc.getMesh()
                            if (result instanceof FileMesh) {
                                const size = result.size
                                const geometry = fileMeshToTHREEGeometry(result)
                                const threeMesh = new THREE.Mesh(geometry, Shader_TextureComposer_Decal)

                                //direction of decal
                                const origin = new THREE.Vector3(0,0,0)
                                const up = new THREE.Vector3(0,1,0)

                                let sizeX = size[0]
                                let sizeY = size[1]
                                let direction = new THREE.Vector3(0,0,-1)

                                switch (layer.face) {
                                    case NormalId.Front:
                                        sizeX = -size[0]
                                        sizeY = size[1]
                                        direction = new THREE.Vector3(0,0,-1)
                                        break
                                    case NormalId.Back:
                                        sizeX = -size[0]
                                        sizeY = size[1]
                                        direction = new THREE.Vector3(0,0,1)
                                        break
                                    case NormalId.Right:
                                        sizeX = -size[2]
                                        sizeY = size[1]
                                        direction = new THREE.Vector3(1,0,0)
                                        break
                                    case NormalId.Left:
                                        sizeX = -size[2]
                                        sizeY = size[1]
                                        direction = new THREE.Vector3(-1,0,0)
                                        break
                                    case NormalId.Top:
                                        sizeX = -size[0]
                                        sizeY = size[2]
                                        direction = new THREE.Vector3(0,1,0)
                                        break
                                    case NormalId.Bottom:
                                        sizeX = size[0]
                                        sizeY = -size[2]
                                        direction = new THREE.Vector3(0,-1,0)
                                        break
                                }

                                //size and position of texture
                                const sizeMatrix = new THREE.Matrix4().makeScale(1 / sizeX, 1 / sizeY, 1)
                                const translationMatrix = new THREE.Matrix4().makeTranslation(sizeX / 2,sizeY / 2, 0)

                                const lookAt = new THREE.Matrix4().lookAt(origin, direction, up)

                                //calculate projection matrix
                                const decalProjMatrix = sizeMatrix.multiply(translationMatrix.multiply(lookAt.invert()))

                                threeMesh.onBeforeRender = () => {
                                    threeMesh.material.uniforms.uTexture.value = layerTexture
                                    threeMesh.material.uniforms.uTextureProjMat.value = decalProjMatrix
                                    threeMesh.material.uniforms.uDecalNormal.value = direction
                                    threeMesh.material.uniformsNeedUpdate = true
                                }

                                composeInsts.push(threeMesh)
                            }
                        }
                        break
                    default:
                        composeInsts.push(await TextureComposer.simpleMesh(
                            "CompositQuad",
                            Shader_TextureComposer_FullscreenQuad,
                            {
                                uTexture: {value: layerTexture},
                                uOffset: {value: new THREE.Vector2(0, 0)},
                                uSize: {value: new THREE.Vector2(1, 1)}
                            }
                        ))
                        warn(false, `Unsupported uvType: ${layer.uvType}, treating as Normal`)
                }
            } else if (layer instanceof ColorLayer && textureType === layer.textureType) {
                const color = layer.color
                const colorValue = new THREE.Color(color.R, color.G, color.B)

                hasColorLayer = true

                if (this.avatarType === "R15" || this.bodyPart === BodyPart.Head) {
                    composeInsts.push(await TextureComposer.simpleMesh(
                        "CompositQuad",
                        Shader_TextureComposer_FullscreenQuad_Color,
                        {
                            uColor: {value: colorValue}
                        }
                    ))
                } else {
                    let meshName = "CompositQuad"

                    switch (layer.bodyPart) {
                        case BodyPart.LeftArm:
                            meshName = "CompositLeftArmBase"
                            break
                        case BodyPart.LeftLeg:
                            meshName = "CompositLeftLegBase"
                            break
                        case BodyPart.RightArm:
                            meshName = "CompositRightArmBase"
                            break
                        case BodyPart.RightLeg:
                            meshName = "CompositRightLegBase"
                            break
                        case BodyPart.Torso:
                            meshName = "CompositTorsoBase"
                            break
                    }

                    composeInsts.push(await TextureComposer.simpleMesh(
                        meshName,
                        Shader_TextureComposer_Flat_Color,
                        {
                            uColor: {value: colorValue}
                        }
                    ))
                }
            }
        }

        //render texture
        if (composeInsts.length === 0) {
            this.finishManagedTextures(textureType)
            return undefined
        }

        TextureComposer.new(width, height, textureType === "color" ? THREE.LinearSRGBColorSpace : THREE.NoColorSpace, THREE.RepeatWrapping, noMipmaps)
        TextureComposer.cameraSize(camWidth, camHeight)
        for (const inst of composeInsts) {
            TextureComposer.add(inst)
        }
        const renderTarget = TextureComposer.render()
        this.toDispose.push(renderTarget)

        this.finishManagedTextures(textureType)

        const linearRenderTarget = renderTarget
        const lineartexture = renderTarget.texture
        lineartexture.wrapS = THREE.RepeatWrapping
        lineartexture.wrapT = THREE.RepeatWrapping
        lineartexture.needsUpdate = true

        let texture = lineartexture
        let renderTargetFinal: THREE.WebGLRenderTarget = linearRenderTarget

        //gamme correction pass
        if (textureType === "color") {
            const gammaInst = await TextureComposer.simpleMesh(
                "CompositQuad",
                Shader_TextureComposer_Gamma,
                {
                    uTexture: {value: lineartexture},
                    uOffset: {value: new THREE.Vector2(0, 0)},
                    uSize: {value: new THREE.Vector2(1, 1)}
                }
            )

            TextureComposer.new(width, height, THREE.SRGBColorSpace, THREE.RepeatWrapping, noMipmaps)
            TextureComposer.cameraSize(camWidth, camHeight)
            TextureComposer.add(gammaInst)
            renderTargetFinal = TextureComposer.render()
            this.toDispose.push(renderTargetFinal)
            texture = renderTargetFinal.texture
        }

        if (linearRenderTarget !== renderTargetFinal) {
            linearRenderTarget.dispose()
            this.removeFromToDispose(linearRenderTarget)
        }

        this.resultRenderTarget = renderTargetFinal

        //resampling mode
        texture.magFilter = this.resampleMode === ResamplerMode.Default ? THREE.LinearFilter : THREE.NearestFilter

        /*if (textureType === "normal") {
            const material = new THREE.MeshBasicMaterial({ map: texture });
            const geometry = new THREE.PlaneGeometry(4, 4);
            const mesh = new THREE.Mesh(geometry, material);
            mesh.position.set(4,2,0)
            mesh.rotateY(Math.PI)
            getScene().add(mesh);
        }*/

        //set transparent to false if color layer has no transparent pixels
        let hasTransparency = false

        const rbxRenderer = RBXRenderer.getRenderer()
        if (!hasColorLayer && rbxRenderer || FLAGS.RENDERTARGET_TO_CANVASTEXTURE && rbxRenderer) {
            const data = new Uint8Array(width * height * 4)
            await rbxRenderer.readRenderTargetPixelsAsync(renderTargetFinal, 0, 0, width, height, data)
            
            for (let i = 3; i < data.length; i += 4) {
                if (data[i] < 255) {
                    hasTransparency = true
                    break
                }
            }

            if (FLAGS.RENDERTARGET_TO_CANVASTEXTURE) {
                //texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat)
                //texture.colorSpace = textureType === "color" ? THREE.SRGBColorSpace : THREE.NoColorSpace
                const ogTexture = texture

                texture = imageDataToCanvasTexture(data, width, height)
                this.toDispose.push(texture)
                texture.colorSpace = textureType === "color" ? THREE.SRGBColorSpace : THREE.NoColorSpace
                texture.wrapS = ogTexture.wrapS
                texture.wrapT = ogTexture.wrapT
                texture.minFilter = ogTexture.minFilter
                texture.magFilter = ogTexture.magFilter
                texture.generateMipmaps = ogTexture.generateMipmaps
                ogTexture.dispose()
                this.removeFromToDispose(ogTexture)
            }
        }

        if (!this.transparent) {
            hasTransparency = false
        }
        //document.body.appendChild(canvas)
        texture.needsUpdate = true
        return [texture, hasTransparency]
    }

    /**
     * Uses canvas2d for composing textures, no issues with transparency unlike full compose
     */
    async compileTexture_SimpleCompose(textureType: TextureType): Promise<[THREE.Texture, boolean] | undefined> {
        const layerTextures = await this.loadTextures(textureType)
        const colorTextures = await this.loadTextures("color")

        const canvas = document.createElement("canvas")
        const ctx = canvas.getContext("2d")

        let imgWidth = 2
        let imgHeight = 2
        for (const [, img] of layerTextures) {
            imgWidth = Math.max(imgWidth, img.width)
            imgHeight = Math.max(imgHeight, img.height)
        }
        canvas.width = imgWidth
        canvas.height = imgHeight

        if (!ctx) {
            throw new Error("Failed to get CanvasContext")
        }

        const texture: THREE.CanvasTexture = new THREE.CanvasTexture(canvas)
        this.toDispose.push(texture)
        texture.colorSpace = textureType === "color" ? THREE.SRGBColorSpace : THREE.NoColorSpace
        texture.wrapS = THREE.RepeatWrapping
        texture.wrapT = THREE.RepeatWrapping
        if (this.isDecal || !this.canHaveMipmaps) {
            texture.generateMipmaps = false
        }

        for (const layer of this.layers) {
            if (layer instanceof TextureLayer && layer[textureType]) {
                let layerTexture: HTMLImageElement | HTMLCanvasElement | undefined = layerTextures.get(layer[textureType])
                if (layerTexture && textureType !== "color" && layer["color"]) {
                    const colorTexture = colorTextures.get(layer["color"])
                    if (colorTexture) {
                        layerTexture = fastMask(colorTexture, layerTexture)
                        //const maskedImageData = applyCanvasMask(layerTexture, colorTexture, colorTexture.width, colorTexture.height)
                        //layerTexture = imageDataToCanvas(maskedImageData)
                    }
                }

                if (layerTexture) {
                    mapImg(ctx, layerTexture, 0, 0, layerTexture.width, layerTexture.height, 0, 0, canvas.width, canvas.height)
                }
            } else if (layer instanceof ColorLayer && layer.textureType === textureType) {
                const color = layer.color.toColor3uint8()
                ctx.fillStyle = `rgb(${color.R},${color.G},${color.B})`
                ctx.fillRect(0,0,canvas.width,canvas.height)
            }
        }

        //set transparent to false if color layer has no transparent pixels
        let hasTransparency = false
        if (this.transparent || FLAGS.RENDERTARGET_TO_CANVASTEXTURE) {
            const imageData = ctx.getImageData(0,0, canvas.width, canvas.height)
            const data = imageData.data

            for (let i = 3; i < data.length; i += 4) {
                if (data[i] < 255) {
                    hasTransparency = true
                    break
                }
            }

            /*if (FLAGS.RENDERTARGET_TO_DATATEXTURE) {
                texture = new THREE.DataTexture(data, imageData.width, imageData.height, THREE.RGBAFormat)
                texture.colorSpace = textureType === "color" ? THREE.SRGBColorSpace : THREE.NoColorSpace
                texture.flipY = true
            }*/
        } else {
            hasTransparency = false
        }

        //resampling mode
        texture.magFilter = this.resampleMode === ResamplerMode.Default ? THREE.LinearFilter : THREE.NearestFilter

        //document.body.appendChild(canvas)
        texture.needsUpdate = true
        return [texture, hasTransparency]
    }

    async compileTexture_DirectCompose(textureType: TextureType): Promise<[THREE.Texture, boolean] | undefined> {
        let textureUrl: string | undefined = undefined

        for (const layer of this.layers) {
            if (layer instanceof TextureLayer) {
                if (layer[textureType]) {
                    textureUrl = layer[textureType]
                }
            }
        }

        if (textureUrl) {
            let hasTransparency = true
            if (!this.transparent) {
                hasTransparency = false
            }

            const textureParams: TextureParams = {
                colorSpace: textureType === "color" ? THREE.SRGBColorSpace : THREE.NoColorSpace,
                wrapS: THREE.RepeatWrapping,
                wrapT: THREE.RepeatWrapping,
                generateMipmaps: this.canHaveMipmaps,
                //resampling mode
                magFilter: this.resampleMode === ResamplerMode.Default ? THREE.LinearFilter : THREE.NearestFilter
            }
            const texture = await getManagedTexture(textureUrl, textureParams)
            this.managedTextures.push({url: textureUrl, params: textureParams})
            
            return texture ? [texture, hasTransparency] : undefined
        }
    }

    getComposeType(textureType: TextureType): "full" | "simple" | "direct" | undefined {
        let hasSpecialUVType = false
        let hasColorLayer = false
        let hasLayerOfType = false

        for (const layer of this.layers) {
            if (layer instanceof TextureLayer) {
                if (layer.uvType !== "Normal") {
                    hasSpecialUVType = true
                }
                if (layer[textureType] && layer[textureType].length > 0) {
                    hasLayerOfType = true
                }
            }

            if (layer instanceof ColorLayer) {
                if (layer.textureType === textureType) {
                    hasColorLayer = true
                    hasLayerOfType = true
                }
            }
        }

        if (!hasLayerOfType) return

        if ((hasSpecialUVType || this.bodyPart !== undefined) && FLAGS.USE_RENDERTARGET) { //full texture compositing using rendertarget
            return "full"
        } else if ((this.layers.length > 1 || hasColorLayer) && FLAGS.USE_RENDERTARGET) { //simple texture compositing
            return "simple"
        } else { //if theres only one texture, no composing is needed
            return "direct"
        }
    }

    async compileTexture(textureType: TextureType, meshDesc: MeshDesc): Promise<[THREE.Texture, boolean] | undefined> {
        const composeType = this.getComposeType(textureType)

        if (!composeType) return

        //full texture compositing
        switch (composeType) {
            case "full":
                return this.compileTexture_FullCompose(textureType, meshDesc)
            case "simple":
                return this.compileTexture_SimpleCompose(textureType)
            case "direct":
                return this.compileTexture_DirectCompose(textureType)
        }
    }

    hasTransparency(): boolean {
        let hasTransparency = this.transparent

        if (this.noTextureTransparency) {
            hasTransparency = false //used to stop material from being transparent if there is no reason to do so
        }

        if (this.transparency > 0.01) {
            hasTransparency = true
        }

        return hasTransparency
    }

    async compileMaterial(meshDesc: MeshDesc): Promise<THREE.MeshStandardMaterial | THREE.MeshPhongMaterial> {
        const colorTexturePromise = this.compileTexture("color", meshDesc)
        const normalTexturePromise = this.compileTexture("normal", meshDesc)
        const roughnessTexturePromise = this.compileTexture("roughness", meshDesc)
        const metalnessTexturePromise = this.compileTexture("metalness", meshDesc)
        const emissiveTexturePromise = this.compileTexture("emissive", meshDesc)

        const [colorTextureInfo, normalTextureInfo, roughnessTextureInfo, metalnessTextureInfo, emissiveTextureInfo] = await Promise.all([colorTexturePromise, normalTexturePromise, roughnessTexturePromise, metalnessTexturePromise, emissiveTexturePromise])

        let colorTexture = undefined
        let normalTexture = undefined
        let roughnessTexture = undefined
        let metalnessTexture = undefined
        let emissiveTexture = undefined

        let hasEmissive = false

        if (colorTextureInfo) {
            colorTexture = colorTextureInfo[0]
            if (!colorTextureInfo[1]) {
                this.noTextureTransparency = true
            }
        }
        if (normalTextureInfo) {
            normalTexture = normalTextureInfo[0]
        }
        if (roughnessTextureInfo) {
            roughnessTexture = roughnessTextureInfo[0]
        }
        if (metalnessTextureInfo) {
            metalnessTexture = metalnessTextureInfo[0]
        }
        if (emissiveTextureInfo) {
            emissiveTexture = emissiveTextureInfo[0]
            if (emissiveTexture) {
                hasEmissive = true
            }
        }

        const hasTransparency = this.hasTransparency()

        let material = undefined

        const textureTemplate: Partial<THREE.MeshStandardMaterialParameters> = {}
        if (colorTexture) textureTemplate.map = colorTexture
        if (normalTexture) textureTemplate.normalMap = normalTexture
        if (roughnessTexture) textureTemplate.roughnessMap = roughnessTexture
        if (metalnessTexture) textureTemplate.metalnessMap = metalnessTexture
        if (emissiveTexture) textureTemplate.emissiveMap = emissiveTexture

        if (normalTexture || roughnessTexture || metalnessTexture || emissiveTexture) { //PBR
            material = new THREE.MeshStandardMaterial({
                ...textureTemplate,
                emissiveIntensity: hasEmissive ? this.emissiveStrength : 0, //1/Math.sqrt(40) * Math.sqrt(this.emissiveStrength) : 0,
                emissive: hasEmissive ? new THREE.Color(this.emissiveTint.R, this.emissiveTint.G, this.emissiveTint.B) : new THREE.Color(0,0,0),
                transparent: hasTransparency,
                opacity: 1 - this.transparency,
                side: this.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
                visible: this.visible,
                vertexColors: true,
                shadowSide: THREE.BackSide,
                polygonOffset: this.isDecal ? true : false,
                polygonOffsetFactor: this.isDecal ? -1.0 : 0,
                polygonOffsetUnits: this.isDecal ? 0.05 : 0,
                depthWrite: this.transparency > 0 ? false : true,
            })

            material.onBeforeCompile = (shader => {
                shader.fragmentShader = shader.fragmentShader.replace(
                    `#include <emissivemap_fragment>`,
                    `#ifdef USE_EMISSIVEMAP

	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );

	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE

		// use inline sRGB decode until browsers properly support SRGB8_ALPHA8 with video textures (#26516)

		emissiveColor = sRGBTransferEOTF( emissiveColor );

	#endif

	totalEmissiveRadiance *= emissiveColor.rgb * diffuseColor.rgb;

#endif`
                )
            })
        } else { //NOT PBR
            material = new THREE.MeshPhongMaterial({
                ...textureTemplate,
                specular: new THREE.Color(1 / 102, 1 / 102, 1 / 102),
                shininess: 9,
                transparent: hasTransparency,
                opacity: 1 - this.transparency,
                side: this.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
                visible: this.visible,
                vertexColors: true,
                shadowSide: THREE.BackSide,
                polygonOffset: this.isDecal ? true : false,
                polygonOffsetFactor: this.isDecal ? -1.0 : 0,
                polygonOffsetUnits: this.isDecal ? 0.05 : 0,
                depthWrite: this.transparency > 0 ? false : true,
            })
        }

        this.result = material
        return material
    }

    fromMaterialDesc(other: MaterialDesc) {
        this.transparency = other.transparency
        this.transparent = other.transparent
        this.visible = other.visible
    }

    updateTransparency() {
        if (this.result) {
            const ogHasTransparency = this.result.transparent
            this.result.transparent = this.hasTransparency()
            this.result.opacity = 1 - this.transparency
            this.result.depthWrite = this.transparency > 0 ? false : true

            if (ogHasTransparency !== this.result.transparent) {
                this.result.needsUpdate = true
            }
        }
    }

    updateVisibility() {
        if (this.result) {
            this.result.visible = this.visible
        }
    }

    updateResult() {
        this.updateTransparency()
        this.updateVisibility()
    }

    addClothingLayers(parent: Instance) {
        const pants = parent.FindFirstChildOfClass("Pants")
        if (pants) {
            const pantsLayer = new TextureLayer()
            pantsLayer.color = pants.Prop("PantsTemplate") as string
            pantsLayer.uvType = "Pants"
            this.layers.push(pantsLayer)
        }

        const shirt = parent.FindFirstChildOfClass("Shirt")
        if (shirt) {
            const shirtLayer = new TextureLayer()
            shirtLayer.color = shirt.Prop("ShirtTemplate") as string
            shirtLayer.uvType = "Shirt"
            this.layers.push(shirtLayer)
        }

        const tShirt = parent.FindFirstChildOfClass("ShirtGraphic")
        if (tShirt) {
            const tShirtLayer = new TextureLayer()
            tShirtLayer.color = tShirt.Prop("Graphic") as string
            tShirtLayer.uvType = "TShirt"
            this.layers.push(tShirtLayer)
        }
    }

    addDecals(child: Instance, defaultUVType: TextureLayerUV = "Decal", needsWrapTextureTranfer: boolean = false) {
        const decalsFound: [number, TextureLayer][] = []

        const decals = child.GetChildren()
        for (const decal of decals) {
            if (decal.className === "Decal" && (!needsWrapTextureTranfer || decal.FindFirstChildOfClass("WrapTextureTransfer"))) {
                let decalTexture = decal.Property("Texture") as string | Content
                if (decalTexture instanceof Content) {
                    decalTexture = decalTexture.uri ?? ""
                }

                const metallnessMap = decal.HasProperty("MetalnessMap") ? decal.Prop("MetalnessMap") as string|Content : undefined
                const normalMap = decal.HasProperty("NormalMap") ? decal.Prop("NormalMap") as string|Content : undefined
                const roughnessMap = decal.HasProperty("RoughnessMap") ? decal.Prop("RoughnessMap") as string|Content : undefined

                const decalLayer = new TextureLayer()
                decalLayer.color = decalTexture
                if (metallnessMap instanceof Content) {
                    decalLayer.metalness = metallnessMap?.uri
                } else {
                    decalLayer.metalness = metallnessMap
                }
                if (normalMap instanceof Content) {
                    decalLayer.normal = normalMap?.uri
                } else {
                    decalLayer.normal = normalMap
                }
                if (roughnessMap instanceof Content) {
                    decalLayer.roughness = roughnessMap?.uri
                } else {
                    decalLayer.roughness = roughnessMap
                }

                if (child.Prop("Name") as string === "Head" && isAffectedByHumanoid(child)) {
                    decalLayer.uvType = "Normal"
                    this.canHaveMipmaps = false
                } else {
                    decalLayer.uvType = defaultUVType
                    decalLayer.face = decal.Prop("Face") as number
                }

                let ZIndex = 1
                if (decal.HasProperty("ZIndex")) {
                    ZIndex = decal.Prop("ZIndex") as number
                }

                decalsFound.push([ZIndex, decalLayer])
            }
        }

        decalsFound.sort((a, b) => {
            return a[0] - b[0]
        })

        for (const decalFound of decalsFound) {
            this.layers.push(decalFound[1])
        }

        return decalsFound
    }

    fromInstance(child: Instance) {
        if (child.HasProperty("Transparency")) {
            const transparency = child.Prop("Transparency") as number
            if (transparency !== 0) {
                if (transparency <= 0.99) {
                    this.transparent = true
                    this.transparency = transparency
                } else {
                    this.visible = false
                }
            }
        }

        if (child.HasProperty("DoubleSided")) {
            if (child.Prop("DoubleSided")) {
                this.doubleSided = true
            }
        }

        switch (child.className) {
            case "WedgePart":
            case "Part": {
                this.fromPart(child)
    
                break
            }
            case "MeshPart": {
                this.fromMeshPart(child)
                
                break
            }
            case "Decal": {
                this.fromDecal(child)

                break
            }
        }

        if (this.getTexturesOfType("normal").length > 0) {
            this.layers.unshift(new ColorLayer(new Color3(0.5,0.5,1), undefined, "normal"))
        }
        if (this.getTexturesOfType("metalness").length > 0) {
            this.layers.unshift(new ColorLayer(new Color3(0,0,0), undefined, "metalness"))
        }
        if (this.getTexturesOfType("roughness").length > 0) {
            this.layers.unshift(new ColorLayer(new Color3(1,1,1), undefined, "roughness"))
        }
    }

    fromPart(child: Instance) {
        const specialMesh = child.FindFirstChildOfClass("SpecialMesh")
        if (specialMesh) {
            switch (specialMesh.Property("MeshType")) {
                case MeshType.FileMesh: {
                    if (isAffectedByHumanoid(child)) {
                        const partColor = (child.Prop("Color") as Color3uint8).toColor3()
                        const partcolorLayer = new ColorLayer(partColor)
                        this.layers.push(partcolorLayer)
                    } else if ((specialMesh.Prop("TextureId") as string).length <= 0) {
                        const partColor = (child.Prop("Color") as Color3uint8).toColor3()
                        const colorLayer = new ColorLayer(partColor)
                        this.layers.push(colorLayer)
                    }

                    const colorLayer = new TextureLayer()
                    colorLayer.color = specialMesh.Property("TextureId") as string
                    this.layers.push(colorLayer)
                    break
                }
                default: {
                    const partColor = (child.Prop("Color") as Color3uint8).toColor3()
                    const colorLayer = new ColorLayer(partColor)
                    this.layers.push(colorLayer)
                    break
                }
            }

            //decal
            if ((specialMesh.Prop("TextureId") as string).length < 1 || !isAffectedByHumanoid(child)) {
                if (this.addDecals(child, "Normal").length > 0) this.canHaveMipmaps = false
            }
        } else {
            const affectedByHumanoid = isAffectedByHumanoid(child)
            if (affectedByHumanoid) { //clothing and stuff
                const parent = child.parent
                const humanoid = parent?.FindFirstChildOfClass("Humanoid")

                const bodyPart = BodyPartNameToEnum[child.Prop("Name") as string]
                if (bodyPart) {
                    this.bodyPart = bodyPart
                    this.avatarType = AvatarType.R6
                }

                if (parent) {
                    const otherBodyParts = parent.GetChildren()
                    for (const otherBodyPart of otherBodyParts) {
                        if (otherBodyPart.className === "Part" && BodyPartNameToEnum[otherBodyPart.Prop("Name") as string]) {
                            const partColor = (otherBodyPart.Prop("Color") as Color3uint8).toColor3()
                            const colorLayer = new ColorLayer(partColor, BodyPartNameToEnum[otherBodyPart.Prop("Name") as string])
                            this.layers.push(colorLayer)
                        }
                    }
                }

                if (parent && humanoid && humanoid.Property("RigType") === HumanoidRigType.R6) {
                    //get texture of body part based on CharacterMesh
                    let overlayTextureId = -1n
                    let baseTextureId = -1n
                    const children2 = parent.GetChildren()
                    for (const child2 of children2) {
                        if (child2.className === "CharacterMesh") {
                            if (BodyPartNameToEnum[child.Property("Name") as string] === child2.Property("BodyPart")) {
                                overlayTextureId = child2.Prop("OverlayTextureId") as bigint
                                baseTextureId = child2.Prop("BaseTextureId") as bigint
                            }
                        }
                    }

                    if (baseTextureId > 0n) {
                        const baseTextureLayer = new TextureLayer()
                        baseTextureLayer.color = `rbxassetid://${baseTextureId}`
                        this.layers.push(baseTextureLayer)
                    }

                    //clothing
                    this.addClothingLayers(parent)

                    //apply overlay
                    if (overlayTextureId > 0n) {
                        const overlayTextureLayer = new TextureLayer()
                        overlayTextureLayer.color = `rbxassetid://${overlayTextureId}`
                        this.layers.push(overlayTextureLayer)
                    }
                }
            } else {
                const partColor = (child.Prop("Color") as Color3uint8).toColor3()
                const colorLayer = new ColorLayer(partColor)
                this.layers.push(colorLayer)

                if (this.addDecals(child).length > 0) this.canHaveMipmaps = false
            }
        }
    }

    fromMeshPart(child: Instance) {
        let affectedByHumanoid = isAffectedByHumanoid(child)

        let meshPartTexture = child.PropOrDefault("TextureID", undefined) as string | undefined
        if (!meshPartTexture) {
            const textureContent = child.PropOrDefault("TextureContent", undefined) as Content | undefined
            meshPartTexture = textureContent?.uri || ""
        }
        const surfaceAppearance = child.FindLastChildOfClass("SurfaceAppearance")
        let surfaceAppearanceAlphaMode = AlphaMode.Overlay
        if (surfaceAppearance) {
            surfaceAppearanceAlphaMode = surfaceAppearance.Prop("AlphaMode") as number
        }

        //part color
        const partColor = (child.Prop("Color") as Color3uint8).toColor3()

        if (surfaceAppearance && surfaceAppearanceAlphaMode === AlphaMode.Transparency) {
            this.transparent = true
        }
        /* else {
            //part color underneath is used by r15 skin and overlay surface appearance, otherwise its just white if it has a texture
            if (affectedByHumanoid || (surfaceAppearance && surfaceAppearanceAlphaMode === AlphaMode.Overlay) || (meshPartTexture.length < 1 && !surfaceAppearance)) {
                const colorLayer = new ColorLayer(partColor)
                this.layers.push(colorLayer)
            } else if (this.transparency === 0) {
                const colorLayer = new ColorLayer(new Color3(1,1,1))
                this.layers.push(colorLayer)
            }
        }*/
        if (affectedByHumanoid || (surfaceAppearance && surfaceAppearanceAlphaMode === AlphaMode.Overlay || (meshPartTexture.length < 1 && !surfaceAppearance))) {
            const colorLayer = new ColorLayer(partColor)
            this.layers.push(colorLayer)
        }

        //surface appearance
        if (surfaceAppearance) { //TODO: do something with AlphaMode property to stop rthro characters from looking like flesh
            const surfaceAppearanceLayer = new TextureLayer()
            surfaceAppearanceLayer.color = surfaceAppearance.Property("ColorMap") as string
            surfaceAppearanceLayer.normal = surfaceAppearance.Property("NormalMap") as string
            surfaceAppearanceLayer.roughness = surfaceAppearance.Property("RoughnessMap") as string
            surfaceAppearanceLayer.metalness = surfaceAppearance.Property("MetalnessMap") as string
            if (surfaceAppearance.HasProperty("EmissiveMaskContent")) {
                surfaceAppearanceLayer.emissive = (surfaceAppearance.Property("EmissiveMaskContent") as Content).uri
                if (surfaceAppearanceLayer.emissive && surfaceAppearanceLayer.emissive.length > 0) {
                    if (surfaceAppearance.HasProperty("EmissiveStrength")) {
                        this.emissiveStrength = surfaceAppearance.Prop("EmissiveStrength") as number

                        if (this.emissiveStrength > 0) {
                            const colorLayer = new ColorLayer(partColor, undefined, "emissive")
                            this.layers.push(colorLayer)
                        }
                    }
                    if (surfaceAppearance.HasProperty("EmissiveTint")) {
                        this.emissiveTint = surfaceAppearance.Prop("EmissiveTint") as Color3
                    }
                }
            }
            this.layers.push(surfaceAppearanceLayer)

            if (surfaceAppearance.Prop("AlphaMode") === AlphaMode.Transparency) {
                this.transparent = true
            }

            this.resampleMode = surfaceAppearance.PropOrDefault("ResampleMode", this.resampleMode) as number

            affectedByHumanoid = false
        }

        //clothing
        if (affectedByHumanoid && child.parent && !surfaceAppearance) {
            const bodyPart = BodyPartNameToEnum[child.Prop("Name") as string]
            if (Object.hasOwn(BodyPartNameToEnum, child.Prop("Name") as string)) {
                this.bodyPart = bodyPart
                this.avatarType = AvatarType.R15
            }

            if (bodyPart !== BodyPart.Head) {
                this.addClothingLayers(child.parent)
            }
        }

        //meshpart texture
        if (!surfaceAppearance && meshPartTexture.length > 0) {
            const textureLayer = new TextureLayer()
            textureLayer.color = meshPartTexture
            this.layers.push(textureLayer)
        }

        //decal
        if ((meshPartTexture.length < 1 && !surfaceAppearance) || !isAffectedByHumanoid(child)) {
            this.addDecals(child)
        }
    }

    fromDecal(child: Instance) {
        this.isDecal = true
        this.transparent = true
        //this.transparency = 0.5

        //this.layers.push(new ColorLayer(new Color3(1,1,1)))

        //we dont actually care about child is we just care about all the decals in child.parent
        if (child.parent) {
            this.addDecals(child.parent, "Normal", true)
        }
    }

    dispose() {
        this.resultRenderTarget = undefined
        this.clearToDispose()
    }
}