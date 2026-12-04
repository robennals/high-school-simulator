/** Every scene the storyteller can deal. */
import type { SceneTemplate } from '../types';
import { SCENES_A } from './a';
import { SCENES_B } from './b';
import { SCENES_C } from './c';
import { CORE } from './core';
import { CROWD_SCENES } from './crowds';

export const SCENES: readonly SceneTemplate[] = [...CORE, ...SCENES_A, ...SCENES_B, ...SCENES_C, ...CROWD_SCENES];
