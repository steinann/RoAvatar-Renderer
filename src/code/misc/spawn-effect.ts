import type { ParticleEmitterWrapper } from "../rblx/instance/ParticleEmitter";
import type { Instance } from "../rblx/rbx";

/**
 * Plays the spawn effect inside the rig
 * 
 * @category Rig
 */
export function PlaySpawnEffect(rig: Instance, ignoreEmit: boolean = true) {
    const hrp = rig.FindFirstChild("HumanoidRootPart")
    if (!hrp) return

    const spawnEffect = hrp.FindFirstChild("SpawnEffect")
    if (!spawnEffect) return

    for (const child of spawnEffect.GetDescendants()) {
        if (child.IsA("ParticleEmitter")) {
            if (!ignoreEmit) {
                const emit = child.GetAttribute("Emit")
                const emitNum = Number(emit)

                if (!isNaN(emitNum)) {
                    const childW = child.w as ParticleEmitterWrapper

                    childW.Emit(Math.min(emitNum, 1000))
                }
            } else {
                child.setProperty("Enabled", true)
                setTimeout(() => child.setProperty("Enabled", false), 250)
            }
        }
    }
}