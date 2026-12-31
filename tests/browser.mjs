/**
 * A headless Chromium that can run the game, for the tests and tools that need the real page.
 * WebGL runs in software here, so pictures are right but frame rates say nothing about a real graphics card.
 */
import { chromium } from 'playwright';

export const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
