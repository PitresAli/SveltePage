/**
 * Distinguishes the two very different reasons `getContext('webgl2')` returns
 * null. Reporting both as "your device doesn't support WebGL2" is misleading:
 * the common case on a machine that worked yesterday is a browser that has
 * switched hardware acceleration off after repeated GPU process crashes, which
 * the user can actually fix.
 */
export function diagnoseWebGL2() {
	if (typeof window === 'undefined') {
		return { ok: false, reason: 'ssr', message: '' };
	}

	if (typeof window.WebGL2RenderingContext === 'undefined') {
		return {
			ok: false,
			reason: 'unsupported',
			message: 'This browser has no WebGL2 support at all.'
		};
	}

	// The API exists, so the browser knows WebGL2 — see whether it will actually
	// hand one over.
	let probe = null;
	try {
		const c = document.createElement('canvas');
		c.width = 1;
		c.height = 1;
		probe = c.getContext('webgl2');
		if (probe) {
			// Release immediately — probing must not itself consume a slot.
			probe.getExtension('WEBGL_lose_context')?.loseContext();
			return { ok: true, reason: 'ok', message: '' };
		}
	} catch {
		/* fall through to the failure case */
	}

	return {
		ok: false,
		reason: 'blocked',
		message:
			'WebGL2 is supported here but the browser refused a context — ' +
			'usually hardware acceleration switched itself off after a GPU crash. ' +
			'Restarting the browser normally fixes it; check chrome://gpu if it does not.'
	};
}
