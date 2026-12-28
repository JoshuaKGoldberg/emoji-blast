import {
	EmojiActor,
	EmojiPhysics,
	EmojiPosition,
	EmojiProcess,
} from "./actor.js";
import { animate, EmojiTick } from "./animate.js";
import { defaultEmojis } from "./emojis.js";
import { EmojiEvents, initializeEvents } from "./events.js";
import { grabAndToss } from "./grabAndToss.js";
import { mergeFunctionObjects } from "./mergeFunctions.js";
import { createStyleElementAndClass } from "./styles.js";
import { MakePartial, obtainValue, shuffleArray } from "./utils.js";

/**
 * Settings to launch a blast of emojis! 🎆
 */
export interface EmojiBlastSettings {
	/**
	 * Class name to add to all emoji elements.
	 */
	className: string;

	/**
	 * Element container to append elements into.
	 */
	container: SettingValue<HTMLElement>;

	/**
	 * How many emojis to create per blast.
	 */
	emojiCount: SettingValue<number>;

	/**
	 * Allowed potential emoji names to set as textContent.
	 */
	emojis: SettingValue<string[]>;

	/**
	 * Handlers for user interactions with individual emojis.
	 */
	events: EmojiEvents;

	/**
	 * Runtime change constants for emoji element movements.
	 */
	physics: MakePartial<EmojiPhysics, "gravity" | "initialVelocities">;

	/**
	 * How to determine where to place blasts of emojis around the page.
	 */
	position: SettingValue<EmojiPosition>;

	/**
	 * Processes each element just before it's appended to the container.
	 */
	process: EmojiProcess;

	/**
	 * Hook to call on each tick.
	 */
	tick?: EmojiTick;

	/**
	 * How many different types of emojis are allowed within a blast.
	 */
	uniqueness: SettingValue<number>;
}

/**
 * Setting value or a method to create it.
 * @template T Type of the setting value.
 */
export type SettingValue<T> = (() => T) | T;

/**
 * Default class name to add to emoji elements.
 */
export const defaultClassName = "emoji-styles";

/**
 * Default creator for a container element.
 * @returns &lt;div /> element prepended to document.body.
 */
export const defaultCreateContainer = (() => {
	let container: HTMLElement | undefined;

	return () => {
		if (container?.parentNode === document.body) {
			return container;
		}

		container = document.createElement("div");

		// Emojis are offset from where their container is, so it's pinned to the
		// viewport's corner. That makes a stacking context, hence the z-index.
		Object.assign(container.style, {
			left: "0",
			position: "fixed",
			top: "0",
			zIndex: "2147483647",
		});

		document.body.prepend(container);

		return container;
	};
})();

/**
 * Default emojiCount to choose a random number of emoji per blast.
 * @returns Random integer within 14 to 28.
 */
export const defaultEmojiCount = () => Math.floor(Math.random() * 14) + 14;

/**
 * Default runtime change constants for actor movements.
 */
export const defaultPhysics: EmojiPhysics = {
	fontSize: {
		max: 28,
		min: 14,
	},
	framerate: 60,
	gravity: {
		acceleration: 0.35,
		angle: 180,
	},
	initialVelocities: {
		rotation: {
			max: 7,
			min: -7,
		},
		x: {
			max: 7,
			min: -7,
		},
		y: {
			max: -7,
			min: -21,
		},
	},
	preserveOutOfBounds: false,
	rotation: {
		max: 45,
		min: -45,
	},
	rotationDeceleration: 0.98,
};

/**
 * Default position to choose random locations within the page.
 * @returns Random { left, top } integers within the page.
 */
export const defaultPosition = () => ({
	x: Math.random() * innerWidth,
	y: Math.random() * innerHeight,
});

/**
 * Launches a blast of emojis across the page! 🎆
 */
export const emojiBlast = (settings: Partial<EmojiBlastSettings> = {}) => {
	if (typeof settings.physics?.gravity === "number") {
		throw new TypeError(
			"physics.gravity is now an object: use { acceleration: <number> } instead of a bare number.",
		);
	}

	const {
		className = defaultClassName,
		container: containerSetting = defaultCreateContainer,
		emojiCount = defaultEmojiCount,
		emojis = defaultEmojis,
		events = {},
		position = defaultPosition,
		process,
		tick,
		uniqueness = Infinity,
	} = settings;
	const container = obtainValue(containerSetting);

	createStyleElementAndClass(className);

	const physics = {
		...defaultPhysics,
		...settings.physics,
		gravity: {
			...defaultPhysics.gravity,
			...(settings.physics !== undefined ? settings.physics.gravity : {}),
		},
		initialVelocities: {
			...defaultPhysics.initialVelocities,
			...(settings.physics !== undefined
				? settings.physics.initialVelocities
				: {}),
		},
	};

	const emojiSettings = {
		className,
		container,
		// Copy the input array to prevent modifications.
		emojis: shuffleArray(obtainValue(emojis)).slice(0, obtainValue(uniqueness)),
		physics,
		position: obtainValue(position),
		process,
	};

	const blastEmojiCount = obtainValue(emojiCount);
	const actors: EmojiActor[] = [];

	for (let i = 0; i < blastEmojiCount; i += 1) {
		actors.push(new EmojiActor(emojiSettings));
	}

	initializeEvents(
		actors,
		container,
		mergeFunctionObjects(events, grabAndToss),
	);

	return animate(actors, tick);
};
