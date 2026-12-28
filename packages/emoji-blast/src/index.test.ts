import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { emojiBlast, emojiBlasts } from "./index.js";

const position = { x: 200, y: 200 };

const weightless = {
	fontSize: 20,
	gravity: { acceleration: 0 },
	initialVelocities: { rotation: 0, x: 0, y: 0 },
	rotation: 0,
};

const falling = { ...weightless, gravity: { acceleration: 0.35 } };

const getEmojis = () => [
	...document.querySelectorAll<HTMLElement>("[role=img]"),
];

const getCenter = (element: Element) => {
	// CSS transitions run on the browser's own clock, not Vitest's fake one.
	for (const animation of document.getAnimations()) {
		animation.finish();
	}

	const { height, width, x, y } = element.getBoundingClientRect();

	return { x: Math.round(x + width / 2), y: Math.round(y + height / 2) };
};

/**
 * Dispatches a pointer event on whichever element is visibly at a point.
 */
const firePointer = (type: string, x: number, y: number) => {
	document
		.elementFromPoint(x, y)
		?.dispatchEvent(
			new PointerEvent(type, { bubbles: true, clientX: x, clientY: y }),
		);
};

beforeEach(() => {
	vi.useFakeTimers();
});

afterEach(() => {
	// Grabs are tracked across blasts, so any still held need to be let go.
	document.dispatchEvent(new PointerEvent("pointerup"));
	document.body.replaceChildren();
	vi.useRealTimers();
});

describe("emojiBlast", () => {
	it("uses a single type of emoji when uniqueness is 1", () => {
		emojiBlast({
			emojiCount: 20,
			emojis: ["🎆", "🎇", "✨"],
			uniqueness: 1,
		});

		const actual = getEmojis().map((emoji) => emoji.textContent);

		expect(actual).toHaveLength(20);
		expect(new Set(actual).size).toBe(1);
	});

	it("centers emojis on a point when position is provided", () => {
		emojiBlast({ emojiCount: 1, physics: weightless, position });

		const [emoji] = getEmojis();

		expect(getCenter(emoji)).toEqual(position);
	});

	it("processes emojis before they're on the page when process is provided", () => {
		const connected: boolean[] = [];

		emojiBlast({
			emojiCount: 2,
			process: (element) => connected.push(element.isConnected),
		});

		expect(connected).toEqual([false, false]);
	});

	it("moves emojis straight down when only gravity is applied", () => {
		emojiBlast({ emojiCount: 1, physics: falling, position });
		const [emoji] = getEmojis();

		vi.advanceTimersByTime(500);

		const actual = getCenter(emoji);
		expect(actual.x).toBe(position.x);
		expect(actual.y).toBeGreaterThan(position.y);
	});

	it("still launches emojis upwards when only their horizontal velocity is overridden", () => {
		emojiBlast({
			emojiCount: 1,
			physics: { initialVelocities: { x: 0 } },
			position,
		});
		const [emoji] = getEmojis();

		vi.advanceTimersByTime(100);

		const actual = getCenter(emoji);
		expect(actual.x).toBe(position.x);
		expect(actual.y).toBeLessThan(position.y);
	});

	it("removes emojis and stops animating when they've all fallen out of view", () => {
		emojiBlast({ emojiCount: 5 });

		vi.advanceTimersByTime(20_000);

		expect(getEmojis()).toEqual([]);
		expect(vi.getTimerCount()).toBe(0);
	});

	it("removes emojis when they've fully faded out", () => {
		emojiBlast({
			emojiCount: 1,
			physics: { ...weightless, opacityDecay: 10 },
			position,
		});

		vi.advanceTimersByTime(1000);

		expect(getEmojis()).toEqual([]);
	});

	it("freezes emojis in place when stopped", () => {
		const { stop } = emojiBlast({ emojiCount: 1, physics: falling, position });
		const [emoji] = getEmojis();

		stop();
		vi.advanceTimersByTime(500);

		expect(getCenter(emoji)).toEqual(position);
	});

	it("keeps an emoji in place when it's pressed off-center without moving", () => {
		emojiBlast({ emojiCount: 1, physics: weightless, position });
		const [emoji] = getEmojis();

		firePointer("pointerdown", 210, 205);
		vi.advanceTimersByTime(20);
		firePointer("pointerup", 210, 205);
		vi.advanceTimersByTime(500);

		expect(getCenter(emoji)).toEqual(position);
	});

	it("moves an emoji with the pointer when it's dragged", () => {
		emojiBlast({ emojiCount: 1, physics: falling, position });
		const [emoji] = getEmojis();

		firePointer("pointerdown", 200, 200);
		firePointer("pointermove", 230, 160);
		vi.advanceTimersByTime(100);

		expect(getCenter(emoji)).toEqual({ x: 230, y: 160 });
	});

	it("lets an emoji fall when it's released right after being pressed", () => {
		emojiBlast({ emojiCount: 1, physics: falling, position });
		const [emoji] = getEmojis();

		firePointer("pointerdown", 200, 200);
		firePointer("pointerup", 200, 200);
		vi.advanceTimersByTime(500);

		expect(getCenter(emoji).y).toBeGreaterThan(position.y);
	});

	it("throws an emoji onwards and lets it fall when a drag is released", () => {
		emojiBlast({ emojiCount: 1, physics: falling, position });
		const [emoji] = getEmojis();

		firePointer("pointerdown", 200, 200);
		vi.advanceTimersByTime(20);
		firePointer("pointermove", 220, 200);
		vi.advanceTimersByTime(20);
		firePointer("pointerup", 220, 200);
		vi.advanceTimersByTime(100);

		const actual = getCenter(emoji);
		expect(actual.x).toBeGreaterThan(220);
		expect(actual.y).toBeGreaterThan(200);
	});
});

describe("emojiBlasts", () => {
	it("adds another blast when each interval passes", () => {
		emojiBlasts({ emojiCount: 1, interval: 100, physics: weightless });

		vi.advanceTimersByTime(250);

		expect(getEmojis()).toHaveLength(3);
	});

	it("doesn't add blasts when the page is hidden", () => {
		vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
		emojiBlasts({ emojiCount: 1, interval: 100 });

		vi.advanceTimersByTime(250);

		expect(getEmojis()).toEqual([]);
	});

	it("stops adding blasts when cancelled", () => {
		const { cancel } = emojiBlasts({
			emojiCount: 1,
			interval: 100,
			physics: weightless,
		});
		vi.advanceTimersByTime(50);

		cancel();
		vi.advanceTimersByTime(500);

		expect(getEmojis()).toHaveLength(1);
	});
});
