/** Every scene the storyteller can deal. */
import type { SceneTemplate } from '../types';
import { SCENES_A } from './a';
import { SCENES_B } from './b';
import { SCENES_C } from './c';
import { CORE } from './core';

export const SCENES: readonly SceneTemplate[] = [...CORE, ...SCENES_A, ...SCENES_B, ...SCENES_C];
