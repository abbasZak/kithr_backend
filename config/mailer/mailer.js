export async function sendMails({to, subject, text, html, meta = {}}) {
    const driver = process.env.MAIL_DRIVER || 'log';

    if (driver === 'log') {
        console.log("\n--- [MAIL LOG] ---");
        console.log({ to, subject, text, html, meta });
        console.log("------------------\n");
        return { ok: true, provider: "log" };
    }

    throw new Error(`Unsupported mail driver: ${driver}`);
}

