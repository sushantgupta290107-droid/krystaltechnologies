/* Decide how much the 3D world should draw on this device. Returns null when WebGL 2 is missing. */
export function detectQuality() {
  const forced = new URLSearchParams(location.search).get('quality');
  if (forced === 'off') return null;
  let gl = null;
  let gpu = '';
  try {
    const c = document.createElement('canvas');
    gl = c.getContext('webgl2');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }
  } catch {
    gl = null;
  }
  if (!gl) return null;
  if (['low', 'medium', 'high'].includes(forced)) return forced;
  if (/swiftshader|llvmpipe|software|basic render/i.test(gpu)) return 'low';
  if (navigator.connection?.saveData) return 'low';
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height) < 520;
  const memory = navigator.deviceMemory || 4;
  const cores = navigator.hardwareConcurrency || 4;
  if (coarse || small) return memory <= 3 || cores <= 4 ? 'low' : 'medium';
  return memory <= 4 && cores <= 4 ? 'medium' : 'high';
}
