/** Host transfer is intentionally inactive until the Scriptorium receiver is approved.
 * Use the durable local archive and explicit JSON export instead.
 * See docs/scriptorium-receiver.md for a ticket-based, origin-bound handshake.
 */
export function startResultHandover(): () => void {return ()=>{};}
