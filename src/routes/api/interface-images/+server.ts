import { json } from '@sveltejs/kit';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const uploadDirectory = resolve('static/images/projects/interface');
const extensions: Record<string, string> = {
	'image/avif': 'avif',
	'image/gif': 'gif',
	'image/jpeg': 'jpg',
	'image/png': 'png',
	'image/webp': 'webp'
};
const maxFileSize = 12 * 1024 * 1024;

export async function POST({ request }) {
	const form = await request.formData();
	const files = form.getAll('files').filter((value): value is File => value instanceof File);

	if (!files.length || files.length > 20) {
		return json({ ok: false, error: 'Choose between 1 and 20 images.' }, { status: 400 });
	}

	const unsupported = files.find((file) => !extensions[file.type] || file.size > maxFileSize);
	if (unsupported) {
		return json({ ok: false, error: 'Use PNG, JPG, WebP, GIF, or AVIF images under 12 MB each.' }, { status: 400 });
	}

	await mkdir(uploadDirectory, { recursive: true });
	const paths: string[] = [];

	for (const file of files) {
		const name = `interface-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${extensions[file.type]}`;
		await writeFile(resolve(uploadDirectory, name), Buffer.from(await file.arrayBuffer()));
		paths.push(`/images/projects/interface/${name}`);
	}

	return json({ ok: true, paths });
}
