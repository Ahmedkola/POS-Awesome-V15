import { afterEach, describe, expect, it, vi } from "vitest";
import { useLabelDesigner } from "../src/posapp/composables/pos/items/useLabelDesigner";

afterEach(() => vi.unstubAllGlobals());

describe("label designer object IDs", () => {
	for (const nativeUUID of [true, false]) {
		it(`adds, duplicates, pastes and imports objects ${nativeUUID ? "with" : "without"} crypto.randomUUID`, () => {
			let counter = 0;
			const randomUUID = vi.fn(() => `00000000-0000-4000-8000-${String(++counter).padStart(12, "0")}`);
			vi.stubGlobal("crypto", nativeUUID ? { randomUUID } : undefined);
			const designer = useLabelDesigner();
			designer.addText(0, 0, "{item_name}");
			designer.addBarcode(0, 10);
			designer.addRectangle(0, 20);
			designer.addLine(0, 30, "horizontal");
			designer.addDateTime(0, 40);
			designer.addImage(0, 50, "data:image/png;base64,AA==", "logo");
			designer.duplicateSelected();
			designer.copySelected();
			designer.pasteClipboard();
			const ids = designer.objects.value.map((object) => object.id);
			expect(ids).toHaveLength(8);
			expect(new Set(ids).size).toBe(8);
			for (const id of ids) expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
			designer.undo();
			expect(designer.objects.value).toHaveLength(7);
			designer.redo();
			expect(designer.objects.value).toHaveLength(8);
			const layout = JSON.parse(designer.exportLayout());
			delete layout[0].id;
			expect(designer.importLayout(JSON.stringify(layout))).toBe(true);
			expect(designer.objects.value[0].id).toBeTruthy();
			expect(designer.objects.value[0].id).not.toBe(ids[0]);
			expect(new Set(designer.objects.value.map((object) => object.id)).size).toBe(8);
			if (nativeUUID) expect(randomUUID).toHaveBeenCalledTimes(9);
		});
	}
});
