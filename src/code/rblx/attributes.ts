//https://dom.rojo.space/attributes.html

import type { Vec3 } from "../mesh/mesh";
import { warn } from "../misc/logger";
import { rotationMatrixToEulerAngles } from "../misc/misc";
import { CFrame, Color3, NumberSequence, ColorSequence, ColorSequenceKeypoint, NumberSequenceKeypoint, UDim, UDim2, Vector2, Vector3, NumberRange } from "./rbx";
import RBXSimpleView from "./rbx-simple-view";

export const AttributeDataType = {
    String: 0x02,
    Bool: 0x03,
    Int32: 0x04,
    Float32: 0x05,
    Float64: 0x06,
    UDim: 0x09,
    UDim2: 0x0A,
    BrickColor: 0x0E,
    Color3: 0x0F,
    Vector2: 0x10,
    Vector3: 0x11,
    CFrame: 0x14,
    EnumItem: 0x15,
    NumberSequence: 0x17,
    ColorSequence: 0x19,
    NumberRange: 0x1B,
    Rect: 0x1C,
    Font: 0x21,

}

/**
 * @category DataModelProperty
 * (Not to be confused with Enum which is simply an int)
 */
export class EnumItem {
    name: string
    value: number

    constructor(name: string, value: number) {
        this.name = name
        this.value = value
    }
}

/**
 * @category DataModelProperty
 */
export class Rect {
    Min: Vector2
    Max: Vector2

    constructor(min: Vector2, max: Vector2) {
        this.Min = min
        this.Max = max
    }
}

/**
 * @category DataModelProperty
 */
export class Font {
    Weight: number
    Style: number
    Family: string
    CachedFaceId: string

    constructor(weight: number, style: number, family: string, cachedFaceId: string) {
        this.Weight = weight
        this.Style = style
        this.Family = family
        this.CachedFaceId = cachedFaceId
    }
}

/**
 * @category DataModelProperty
 */
export class Attributes {
    map: Map<string,unknown> = new Map()

    fromBuffer(buffer: ArrayBufferLike) {
        if (buffer.byteLength < 4) {
            return
        }

        const simpleView = new RBXSimpleView(buffer)

        const count = simpleView.readUint32()

        for (let i = 0; i < count; i++) {
            const name = simpleView.readUtf8String()
            const type = simpleView.readUint8()

            switch (type) {
                case AttributeDataType.String:
                    this.map.set(name, simpleView.readUtf8String())
                    break
                case AttributeDataType.Bool:
                    this.map.set(name, simpleView.readUint8() > 0)
                    break
                case AttributeDataType.Int32:
                    this.map.set(name, simpleView.readInt32())
                    break
                case AttributeDataType.Float32:
                    this.map.set(name, simpleView.readNormalFloat32())
                    break
                case AttributeDataType.Float64:
                    this.map.set(name, simpleView.readFloat64())
                    break
                case AttributeDataType.UDim:
                    const scale = simpleView.readNormalFloat32()
                    const offset = simpleView.readInt32()
                    this.map.set(name, new UDim(scale, offset))
                    break
                case AttributeDataType.UDim2:
                    const xscale = simpleView.readNormalFloat32()
                    const xoffset = simpleView.readInt32()
                    const x = new UDim(xscale, xoffset)

                    const yscale = simpleView.readNormalFloat32()
                    const yoffset = simpleView.readInt32()
                    const y = new UDim(yscale, yoffset)

                    const udim2 = new UDim2()
                    udim2.X = x
                    udim2.Y = y

                    this.map.set(name, udim2)
                    break
                case AttributeDataType.BrickColor:
                    this.map.set(name, simpleView.readUint32())
                    break
                case AttributeDataType.Color3:
                    this.map.set(name, new Color3(simpleView.readNormalFloat32(), simpleView.readNormalFloat32(), simpleView.readNormalFloat32()))
                    break
                case AttributeDataType.Vector2:
                    this.map.set(name, new Vector2(simpleView.readNormalFloat32(), simpleView.readNormalFloat32()))
                    break
                case AttributeDataType.Vector3:
                    this.map.set(name, new Vector3(simpleView.readNormalFloat32(), simpleView.readNormalFloat32(), simpleView.readNormalFloat32()))
                    break
                case AttributeDataType.CFrame:
                    const cframe = new CFrame()

                    cframe.Position = [simpleView.readNormalFloat32(), simpleView.readNormalFloat32(), simpleView.readNormalFloat32()]
                    const id = simpleView.readUint8()
                    if (id === 0) {
                        const matrix = new Array(9)
                        for (let x = 0; x < 3; x++) {
                            for (let y = 0; y < 3; y++) {
                                matrix[x + y*3] = simpleView.readNormalFloat32()
                            }
                        }

                        cframe.Orientation = rotationMatrixToEulerAngles(matrix)
                        //cframe.Orientation[3] = matrix
                    } else {
                        const orientationTable: {[K in number]: Vec3} = { //TODO: double check this
                            0x02: [0, 0, 0],
                            0x14: [0, 180, 0],
                            0x03: [90, 0, 0],
                            0x15: [-90, -180, 0],
                            0x05: [0, 180, 180],
                            0x17: [0, 0, 180],
                            0x06: [-90, 0, 0],
                            0x18: [90, 180, 0],
                            0x07: [0, 180, 90],
                            0x19: [0, 0, -90],
                            0x09: [0, 90, 90],
                            0x1b: [0, -90, -90],
                            0x0a: [0, 0, 90],
                            0x1c: [0, -180, -9],
                            0x0c: [0, -90, 90],
                            0x1e: [0, 90, -90],
                            0x0d: [-90, -90, 0],
                            0x1f: [90, 90, 0],
                            0x0e: [0, -90, 0],
                            0x20: [0, 90, 0],
                            0x10: [90, -90, 0],
                            0x22: [-90, 90, 0],
                            0x11: [0, 90, 180],
                            0x23: [0, -90, 180],
                        }

                        cframe.Orientation = orientationTable[id]
                    }

                    this.map.set(name, cframe)
                    break
                case AttributeDataType.EnumItem:
                    this.map.set(name, new EnumItem(simpleView.readUtf8String(), simpleView.readUint32()))
                    break
                case AttributeDataType.NumberSequence:
                    {
                        const numberSequence = new NumberSequence()
                        const count = simpleView.readUint32()

                        for (let i = 0; i < count; i++) {
                            const envelope = simpleView.readNormalFloat32()
                            const time = simpleView.readNormalFloat32()
                            const value = simpleView.readNormalFloat32()

                            numberSequence.keypoints.push(new NumberSequenceKeypoint(time, value, envelope))
                        }

                        this.map.set(name, numberSequence)
                        break
                    }
                case AttributeDataType.ColorSequence:
                    {
                        const colorSequence = new ColorSequence()
                        const count = simpleView.readUint32()

                        for (let i = 0; i < count; i++) {
                            simpleView.readNormalFloat32() //envelope
                            const time = simpleView.readNormalFloat32()
                            const r = simpleView.readNormalFloat32()
                            const g = simpleView.readNormalFloat32()
                            const b = simpleView.readNormalFloat32()

                            colorSequence.keypoints.push(new ColorSequenceKeypoint(time, r, g, b))
                        }

                        this.map.set(name, colorSequence)
                        break
                    }
                case AttributeDataType.NumberRange:
                    this.map.set(name, new NumberRange(simpleView.readNormalFloat32(), simpleView.readNormalFloat32()))
                    break
                case AttributeDataType.Rect:
                    this.map.set(name, new Rect(
                        new Vector2(simpleView.readNormalFloat32(), simpleView.readNormalFloat32()),
                        new Vector2(simpleView.readNormalFloat32(), simpleView.readNormalFloat32())
                    ))
                    break
                case AttributeDataType.Font:
                    this.map.set(name, new Font(
                        simpleView.readUint16(),
                        simpleView.readUint8(),
                        simpleView.readUtf8String(),
                        simpleView.readUtf8String()
                    ))
                    break
                default:
                    warn(true, "Unknown AttributeDataType:", type, "for", name)
                    i = count
                    break
            }
        }
    }
}