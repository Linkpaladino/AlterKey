// Reconcile local effects with the shared token state. Position is not part of
// the signature: the native attachment already follows ordinary movement.
export function shadowSignature(token, dpi, config) {
  return JSON.stringify([token.image, token.grid, token.scale, token.rotation, token.visible, dpi, config]);
}

export function createShadowReconciler({ local, createEffect, getToken, isEnabled, onError, getConfig = () => undefined }) {
  const rendered = new Map();
  const failed = new Map();

  function reset() {
    rendered.clear();
    failed.clear();
  }

  async function reconcile(tokens, effects, dpi, isCurrent) {
    const desired = new Map(tokens.map((token) => [token.id, token]));
    const existing = new Map();
    const obsolete = [];
    for (const effect of effects) {
      const id = effect.attachedTo;
      if (!desired.has(id) || existing.has(id)) obsolete.push(effect.id);
      else existing.set(id, effect);
    }
    for (const id of rendered.keys()) if (!desired.has(id)) rendered.delete(id);
    for (const id of failed.keys()) if (!desired.has(id)) failed.delete(id);
    if (obsolete.length && isCurrent()) await local.deleteItems(obsolete);

    async function syncToken(token) {
      if (!isCurrent()) return;
      const id = token.id;
      const effect = existing.get(id);
      const previous = rendered.get(id);
      const config = getConfig(token);
      const signature = shadowSignature(token, dpi, config);
      if (effect && previous?.effectId === effect.id && previous.signature === signature) return;
      if (failed.get(id) === signature) return;
      try {
        const next = await createEffect(token, dpi, config);
        if (!isCurrent()) return;
        // A mask may load asynchronously. Do not apply outdated shape or position.
        const latest = await getToken(id);
        if (!isCurrent() || !isEnabled(latest) || shadowSignature(latest, dpi, getConfig(latest)) !== signature) return;
        next.position = {
          x: next.position.x + latest.position.x - token.position.x,
          y: next.position.y + latest.position.y - token.position.y,
        };
        if (effect) {
          await local.updateItems([effect.id], ([item]) => {
            if (!item) return;
            item.position = next.position;
            item.width = next.width;
            item.height = next.height;
            item.uniforms = next.uniforms;
            if (next.disableAttachmentBehavior &&
                JSON.stringify(item.disableAttachmentBehavior) !== JSON.stringify(next.disableAttachmentBehavior)) {
              item.disableAttachmentBehavior = next.disableAttachmentBehavior;
            }
            if (typeof next.visible === "boolean" && item.visible !== next.visible) {
              item.visible = next.visible;
            }
            // Updating uniforms must not replace or recompile the shader source.
            if (item.sksl !== next.sksl) {
              item.sksl = next.sksl;
            }
          });
        } else {
          await local.addItems([next]);
        }
        if (!isCurrent()) return;
        failed.delete(id);
        rendered.set(id, { effectId: effect?.id ?? next.id, signature });
      } catch (error) {
        if (!isCurrent()) return;
        // A single inaccessible image must not prevent other shadows from rendering.
        failed.set(id, signature);
        rendered.delete(id);
        if (effect) {
          try { await local.deleteItems([effect.id]); } catch (cleanupError) { onError(id, cleanupError); }
        }
        onError(id, error);
      }
    }

    // Four independent workers: a slow image must not hold up the next batch.
    let index = 0;
    async function worker() {
      while (index < tokens.length && isCurrent()) await syncToken(tokens[index++]);
    }
    await Promise.all(Array.from({ length: Math.min(4, tokens.length) }, worker));
  }

  return { reconcile, reset };
}
