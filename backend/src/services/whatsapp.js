// Manual sharing only. No external WhatsApp requests are made.
export const waEnabled = () => false
export async function sendPdf() { throw Object.assign(new Error('Use manual WhatsApp sharing.'), { status: 409, expose: true }) }
export function queuePdf() {}
