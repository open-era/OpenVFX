import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { cageFront, sandBed } from '../../shapes/mesh-cages-sink.ts';

type Param =
  | 'count'
  | 'spread'
  | 'cageSize'
  | 'sinkDepth'
  | 'stagger'
  | 'tilt'
  | 'grains'
  | 'grainSize'
  | 'dust'
  | 'ripple';

/** Total play length in seconds. Every layer ends before this. */
const DURATION = 3.0;
/** Seconds before the first cage begins to sink. */
const WAVE_START = 0.24;
/** Seconds each cage takes to sink below the sand. */
const SINK_DUR = 1.35;
/** Half-width of the unit-tall wire cage model, and the 2D front fallback's quad per unit height. */
const CAGE_HALF = 0.4324;
const FALL_HALF_W = 0.5765;
const FALL_HALF_H = 0.5814;

// Wire mesh cage solid, [right, away, up], centred on x/y, base on the ground, one unit tall: 32 thin bars.
const CAGE_POSITIONS = [
  -0.4098, 0.3873, 0, 0.4098, 0.3873, 0, 0.4098, 0.4324, 0, -0.4098, 0.4324, 0, -0.4098, 0.3873, 0.0451,
  0.4098, 0.3873, 0.0451, 0.4098, 0.4324, 0.0451, -0.4098, 0.4324, 0.0451, -0.4098, -0.4324, 0, 0.4098,
  -0.4324, 0, 0.4098, -0.3873, 0, -0.4098, -0.3873, 0, -0.4098, -0.4324, 0.0451, 0.4098, -0.4324, 0.0451,
  0.4098, -0.3873, 0.0451, -0.4098, -0.3873, 0.0451, 0.3873, -0.4098, 0, 0.4324, -0.4098, 0, 0.4324, 0.4098, 0,
  0.3873, 0.4098, 0, 0.3873, -0.4098, 0.0451, 0.4324, -0.4098, 0.0451, 0.4324, 0.4098, 0.0451, 0.3873, 0.4098,
  0.0451, -0.4324, -0.4098, 0, -0.3873, -0.4098, 0, -0.3873, 0.4098, 0, -0.4324, 0.4098, 0, -0.4324, -0.4098,
  0.0451, -0.3873, -0.4098, 0.0451, -0.3873, 0.4098, 0.0451, -0.4324, 0.4098, 0.0451, -0.4098, 0.3936, 0.3238,
  0.4098, 0.3936, 0.3238, 0.4098, 0.4261, 0.3238, -0.4098, 0.4261, 0.3238, -0.4098, 0.3936, 0.3562, 0.4098,
  0.3936, 0.3562, 0.4098, 0.4261, 0.3562, -0.4098, 0.4261, 0.3562, -0.4098, -0.4261, 0.3238, 0.4098, -0.4261,
  0.3238, 0.4098, -0.3936, 0.3238, -0.4098, -0.3936, 0.3238, -0.4098, -0.4261, 0.3562, 0.4098, -0.4261, 0.3562,
  0.4098, -0.3936, 0.3562, -0.4098, -0.3936, 0.3562, 0.3936, -0.4098, 0.3238, 0.4261, -0.4098, 0.3238, 0.4261,
  0.4098, 0.3238, 0.3936, 0.4098, 0.3238, 0.3936, -0.4098, 0.3562, 0.4261, -0.4098, 0.3562, 0.4261, 0.4098,
  0.3562, 0.3936, 0.4098, 0.3562, -0.4261, -0.4098, 0.3238, -0.3936, -0.4098, 0.3238, -0.3936, 0.4098, 0.3238,
  -0.4261, 0.4098, 0.3238, -0.4261, -0.4098, 0.3562, -0.3936, -0.4098, 0.3562, -0.3936, 0.4098, 0.3562,
  -0.4261, 0.4098, 0.3562, -0.4098, 0.1204, 0.9612, 0.4098, 0.1204, 0.9612, 0.4098, 0.1528, 0.9612, -0.4098,
  0.1528, 0.9612, -0.4098, 0.1204, 0.9937, 0.4098, 0.1204, 0.9937, 0.4098, 0.1528, 0.9937, -0.4098, 0.1528,
  0.9937, -0.4098, -0.1528, 0.9612, 0.4098, -0.1528, 0.9612, 0.4098, -0.1204, 0.9612, -0.4098, -0.1204, 0.9612,
  -0.4098, -0.1528, 0.9937, 0.4098, -0.1528, 0.9937, 0.4098, -0.1204, 0.9937, -0.4098, -0.1204, 0.9937, 0.1204,
  -0.4098, 0.9612, 0.1528, -0.4098, 0.9612, 0.1528, 0.4098, 0.9612, 0.1204, 0.4098, 0.9612, 0.1204, -0.4098,
  0.9937, 0.1528, -0.4098, 0.9937, 0.1528, 0.4098, 0.9937, 0.1204, 0.4098, 0.9937, -0.1528, -0.4098, 0.9612,
  -0.1204, -0.4098, 0.9612, -0.1204, 0.4098, 0.9612, -0.1528, 0.4098, 0.9612, -0.1528, -0.4098, 0.9937,
  -0.1204, -0.4098, 0.9937, -0.1204, 0.4098, 0.9937, -0.1528, 0.4098, 0.9937, 0.3873, 0.3873, 0, 0.4324,
  0.3873, 0, 0.4324, 0.4324, 0, 0.3873, 0.4324, 0, 0.3873, 0.3873, 1, 0.4324, 0.3873, 1, 0.4324, 0.4324, 1,
  0.3873, 0.4324, 1, -0.4324, 0.3873, 0, -0.3873, 0.3873, 0, -0.3873, 0.4324, 0, -0.4324, 0.4324, 0, -0.4324,
  0.3873, 1, -0.3873, 0.3873, 1, -0.3873, 0.4324, 1, -0.4324, 0.4324, 1, 0.3873, -0.4324, 0, 0.4324, -0.4324,
  0, 0.4324, -0.3873, 0, 0.3873, -0.3873, 0, 0.3873, -0.4324, 1, 0.4324, -0.4324, 1, 0.4324, -0.3873, 1,
  0.3873, -0.3873, 1, -0.4324, -0.4324, 0, -0.3873, -0.4324, 0, -0.3873, -0.3873, 0, -0.4324, -0.3873, 0,
  -0.4324, -0.4324, 1, -0.3873, -0.4324, 1, -0.3873, -0.3873, 1, -0.4324, -0.3873, 1, -0.4098, 0.3873, 0.9549,
  0.4098, 0.3873, 0.9549, 0.4098, 0.4324, 0.9549, -0.4098, 0.4324, 0.9549, -0.4098, 0.3873, 1, 0.4098, 0.3873,
  1, 0.4098, 0.4324, 1, -0.4098, 0.4324, 1, -0.4098, -0.4324, 0.9549, 0.4098, -0.4324, 0.9549, 0.4098, -0.3873,
  0.9549, -0.4098, -0.3873, 0.9549, -0.4098, -0.4324, 1, 0.4098, -0.4324, 1, 0.4098, -0.3873, 1, -0.4098,
  -0.3873, 1, 0.3873, -0.4098, 0.9549, 0.4324, -0.4098, 0.9549, 0.4324, 0.4098, 0.9549, 0.3873, 0.4098, 0.9549,
  0.3873, -0.4098, 1, 0.4324, -0.4098, 1, 0.4324, 0.4098, 1, 0.3873, 0.4098, 1, -0.4324, -0.4098, 0.9549,
  -0.3873, -0.4098, 0.9549, -0.3873, 0.4098, 0.9549, -0.4324, 0.4098, 0.9549, -0.4324, -0.4098, 1, -0.3873,
  -0.4098, 1, -0.3873, 0.4098, 1, -0.4324, 0.4098, 1, -0.4098, 0.3936, 0.6538, 0.4098, 0.3936, 0.6538, 0.4098,
  0.4261, 0.6538, -0.4098, 0.4261, 0.6538, -0.4098, 0.3936, 0.6862, 0.4098, 0.3936, 0.6862, 0.4098, 0.4261,
  0.6862, -0.4098, 0.4261, 0.6862, -0.4098, -0.4261, 0.6538, 0.4098, -0.4261, 0.6538, 0.4098, -0.3936, 0.6538,
  -0.4098, -0.3936, 0.6538, -0.4098, -0.4261, 0.6862, 0.4098, -0.4261, 0.6862, 0.4098, -0.3936, 0.6862,
  -0.4098, -0.3936, 0.6862, 0.3936, -0.4098, 0.6538, 0.4261, -0.4098, 0.6538, 0.4261, 0.4098, 0.6538, 0.3936,
  0.4098, 0.6538, 0.3936, -0.4098, 0.6862, 0.4261, -0.4098, 0.6862, 0.4261, 0.4098, 0.6862, 0.3936, 0.4098,
  0.6862, -0.4261, -0.4098, 0.6538, -0.3936, -0.4098, 0.6538, -0.3936, 0.4098, 0.6538, -0.4261, 0.4098, 0.6538,
  -0.4261, -0.4098, 0.6862, -0.3936, -0.4098, 0.6862, -0.3936, 0.4098, 0.6862, -0.4261, 0.4098, 0.6862, 0.1204,
  0.3936, 0.0225, 0.1528, 0.3936, 0.0225, 0.1528, 0.4261, 0.0225, 0.1204, 0.4261, 0.0225, 0.1204, 0.3936,
  0.9775, 0.1528, 0.3936, 0.9775, 0.1528, 0.4261, 0.9775, 0.1204, 0.4261, 0.9775, -0.1528, 0.3936, 0.0225,
  -0.1204, 0.3936, 0.0225, -0.1204, 0.4261, 0.0225, -0.1528, 0.4261, 0.0225, -0.1528, 0.3936, 0.9775, -0.1204,
  0.3936, 0.9775, -0.1204, 0.4261, 0.9775, -0.1528, 0.4261, 0.9775, 0.1204, -0.4261, 0.0225, 0.1528, -0.4261,
  0.0225, 0.1528, -0.3936, 0.0225, 0.1204, -0.3936, 0.0225, 0.1204, -0.4261, 0.9775, 0.1528, -0.4261, 0.9775,
  0.1528, -0.3936, 0.9775, 0.1204, -0.3936, 0.9775, -0.1528, -0.4261, 0.0225, -0.1204, -0.4261, 0.0225,
  -0.1204, -0.3936, 0.0225, -0.1528, -0.3936, 0.0225, -0.1528, -0.4261, 0.9775, -0.1204, -0.4261, 0.9775,
  -0.1204, -0.3936, 0.9775, -0.1528, -0.3936, 0.9775, 0.3936, 0.1204, 0.0225, 0.4261, 0.1204, 0.0225, 0.4261,
  0.1528, 0.0225, 0.3936, 0.1528, 0.0225, 0.3936, 0.1204, 0.9775, 0.4261, 0.1204, 0.9775, 0.4261, 0.1528,
  0.9775, 0.3936, 0.1528, 0.9775, 0.3936, -0.1528, 0.0225, 0.4261, -0.1528, 0.0225, 0.4261, -0.1204, 0.0225,
  0.3936, -0.1204, 0.0225, 0.3936, -0.1528, 0.9775, 0.4261, -0.1528, 0.9775, 0.4261, -0.1204, 0.9775, 0.3936,
  -0.1204, 0.9775, -0.4261, 0.1204, 0.0225, -0.3936, 0.1204, 0.0225, -0.3936, 0.1528, 0.0225, -0.4261, 0.1528,
  0.0225, -0.4261, 0.1204, 0.9775, -0.3936, 0.1204, 0.9775, -0.3936, 0.1528, 0.9775, -0.4261, 0.1528, 0.9775,
  -0.4261, -0.1528, 0.0225, -0.3936, -0.1528, 0.0225, -0.3936, -0.1204, 0.0225, -0.4261, -0.1204, 0.0225,
  -0.4261, -0.1528, 0.9775, -0.3936, -0.1528, 0.9775, -0.3936, -0.1204, 0.9775, -0.4261, -0.1204, 0.9775,
];
const CAGE_INDICES = [
  4, 5, 6, 4, 6, 7, 0, 3, 2, 0, 2, 1, 0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 1, 2, 6, 1, 6, 5,
  12, 13, 14, 12, 14, 15, 8, 11, 10, 8, 10, 9, 8, 9, 13, 8, 13, 12, 10, 11, 15, 10, 15, 14, 11, 8, 12, 11, 12,
  15, 9, 10, 14, 9, 14, 13, 20, 21, 22, 20, 22, 23, 16, 19, 18, 16, 18, 17, 16, 17, 21, 16, 21, 20, 18, 19, 23,
  18, 23, 22, 19, 16, 20, 19, 20, 23, 17, 18, 22, 17, 22, 21, 28, 29, 30, 28, 30, 31, 24, 27, 26, 24, 26, 25,
  24, 25, 29, 24, 29, 28, 26, 27, 31, 26, 31, 30, 27, 24, 28, 27, 28, 31, 25, 26, 30, 25, 30, 29, 36, 37, 38,
  36, 38, 39, 32, 35, 34, 32, 34, 33, 32, 33, 37, 32, 37, 36, 34, 35, 39, 34, 39, 38, 35, 32, 36, 35, 36, 39,
  33, 34, 38, 33, 38, 37, 44, 45, 46, 44, 46, 47, 40, 43, 42, 40, 42, 41, 40, 41, 45, 40, 45, 44, 42, 43, 47,
  42, 47, 46, 43, 40, 44, 43, 44, 47, 41, 42, 46, 41, 46, 45, 52, 53, 54, 52, 54, 55, 48, 51, 50, 48, 50, 49,
  48, 49, 53, 48, 53, 52, 50, 51, 55, 50, 55, 54, 51, 48, 52, 51, 52, 55, 49, 50, 54, 49, 54, 53, 60, 61, 62,
  60, 62, 63, 56, 59, 58, 56, 58, 57, 56, 57, 61, 56, 61, 60, 58, 59, 63, 58, 63, 62, 59, 56, 60, 59, 60, 63,
  57, 58, 62, 57, 62, 61, 68, 69, 70, 68, 70, 71, 64, 67, 66, 64, 66, 65, 64, 65, 69, 64, 69, 68, 66, 67, 71,
  66, 71, 70, 67, 64, 68, 67, 68, 71, 65, 66, 70, 65, 70, 69, 76, 77, 78, 76, 78, 79, 72, 75, 74, 72, 74, 73,
  72, 73, 77, 72, 77, 76, 74, 75, 79, 74, 79, 78, 75, 72, 76, 75, 76, 79, 73, 74, 78, 73, 78, 77, 84, 85, 86,
  84, 86, 87, 80, 83, 82, 80, 82, 81, 80, 81, 85, 80, 85, 84, 82, 83, 87, 82, 87, 86, 83, 80, 84, 83, 84, 87,
  81, 82, 86, 81, 86, 85, 92, 93, 94, 92, 94, 95, 88, 91, 90, 88, 90, 89, 88, 89, 93, 88, 93, 92, 90, 91, 95,
  90, 95, 94, 91, 88, 92, 91, 92, 95, 89, 90, 94, 89, 94, 93, 100, 101, 102, 100, 102, 103, 96, 99, 98, 96, 98,
  97, 96, 97, 101, 96, 101, 100, 98, 99, 103, 98, 103, 102, 99, 96, 100, 99, 100, 103, 97, 98, 102, 97, 102,
  101, 108, 109, 110, 108, 110, 111, 104, 107, 106, 104, 106, 105, 104, 105, 109, 104, 109, 108, 106, 107, 111,
  106, 111, 110, 107, 104, 108, 107, 108, 111, 105, 106, 110, 105, 110, 109, 116, 117, 118, 116, 118, 119, 112,
  115, 114, 112, 114, 113, 112, 113, 117, 112, 117, 116, 114, 115, 119, 114, 119, 118, 115, 112, 116, 115, 116,
  119, 113, 114, 118, 113, 118, 117, 124, 125, 126, 124, 126, 127, 120, 123, 122, 120, 122, 121, 120, 121, 125,
  120, 125, 124, 122, 123, 127, 122, 127, 126, 123, 120, 124, 123, 124, 127, 121, 122, 126, 121, 126, 125, 132,
  133, 134, 132, 134, 135, 128, 131, 130, 128, 130, 129, 128, 129, 133, 128, 133, 132, 130, 131, 135, 130, 135,
  134, 131, 128, 132, 131, 132, 135, 129, 130, 134, 129, 134, 133, 140, 141, 142, 140, 142, 143, 136, 139, 138,
  136, 138, 137, 136, 137, 141, 136, 141, 140, 138, 139, 143, 138, 143, 142, 139, 136, 140, 139, 140, 143, 137,
  138, 142, 137, 142, 141, 148, 149, 150, 148, 150, 151, 144, 147, 146, 144, 146, 145, 144, 145, 149, 144, 149,
  148, 146, 147, 151, 146, 151, 150, 147, 144, 148, 147, 148, 151, 145, 146, 150, 145, 150, 149, 156, 157, 158,
  156, 158, 159, 152, 155, 154, 152, 154, 153, 152, 153, 157, 152, 157, 156, 154, 155, 159, 154, 159, 158, 155,
  152, 156, 155, 156, 159, 153, 154, 158, 153, 158, 157, 164, 165, 166, 164, 166, 167, 160, 163, 162, 160, 162,
  161, 160, 161, 165, 160, 165, 164, 162, 163, 167, 162, 167, 166, 163, 160, 164, 163, 164, 167, 161, 162, 166,
  161, 166, 165, 172, 173, 174, 172, 174, 175, 168, 171, 170, 168, 170, 169, 168, 169, 173, 168, 173, 172, 170,
  171, 175, 170, 175, 174, 171, 168, 172, 171, 172, 175, 169, 170, 174, 169, 174, 173, 180, 181, 182, 180, 182,
  183, 176, 179, 178, 176, 178, 177, 176, 177, 181, 176, 181, 180, 178, 179, 183, 178, 183, 182, 179, 176, 180,
  179, 180, 183, 177, 178, 182, 177, 182, 181, 188, 189, 190, 188, 190, 191, 184, 187, 186, 184, 186, 185, 184,
  185, 189, 184, 189, 188, 186, 187, 191, 186, 191, 190, 187, 184, 188, 187, 188, 191, 185, 186, 190, 185, 190,
  189, 196, 197, 198, 196, 198, 199, 192, 195, 194, 192, 194, 193, 192, 193, 197, 192, 197, 196, 194, 195, 199,
  194, 199, 198, 195, 192, 196, 195, 196, 199, 193, 194, 198, 193, 198, 197, 204, 205, 206, 204, 206, 207, 200,
  203, 202, 200, 202, 201, 200, 201, 205, 200, 205, 204, 202, 203, 207, 202, 207, 206, 203, 200, 204, 203, 204,
  207, 201, 202, 206, 201, 206, 205, 212, 213, 214, 212, 214, 215, 208, 211, 210, 208, 210, 209, 208, 209, 213,
  208, 213, 212, 210, 211, 215, 210, 215, 214, 211, 208, 212, 211, 212, 215, 209, 210, 214, 209, 214, 213, 220,
  221, 222, 220, 222, 223, 216, 219, 218, 216, 218, 217, 216, 217, 221, 216, 221, 220, 218, 219, 223, 218, 223,
  222, 219, 216, 220, 219, 220, 223, 217, 218, 222, 217, 222, 221, 228, 229, 230, 228, 230, 231, 224, 227, 226,
  224, 226, 225, 224, 225, 229, 224, 229, 228, 226, 227, 231, 226, 231, 230, 227, 224, 228, 227, 228, 231, 225,
  226, 230, 225, 230, 229, 236, 237, 238, 236, 238, 239, 232, 235, 234, 232, 234, 233, 232, 233, 237, 232, 237,
  236, 234, 235, 239, 234, 239, 238, 235, 232, 236, 235, 236, 239, 233, 234, 238, 233, 238, 237, 244, 245, 246,
  244, 246, 247, 240, 243, 242, 240, 242, 241, 240, 241, 245, 240, 245, 244, 242, 243, 247, 242, 247, 246, 243,
  240, 244, 243, 244, 247, 241, 242, 246, 241, 246, 245, 252, 253, 254, 252, 254, 255, 248, 251, 250, 248, 250,
  249, 248, 249, 253, 248, 253, 252, 250, 251, 255, 250, 255, 254, 251, 248, 252, 251, 252, 255, 249, 250, 254,
  249, 254, 253,
];
const CAGE_GEOMETRY = { kind: 'custom' as const, positions: CAGE_POSITIONS, indices: CAGE_INDICES };

interface Plan {
  x: number;
  y: number;
  varScale: number;
  order: number;
  leanDir: number;
  twist: number;
}

/** The lean of a cage as it beds in: tips in, then rests slightly off level. */
function leanCurve(e: number): number {
  return Math.sin(Math.min(1, e) * Math.PI * 0.9) * 0.85 + 0.3 * e;
}

/** Shared builder for the full and reduced-motion versions (`calm` keeps the same burial, only gentler motion). */
function draw(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(p.count));
  const R = p.spread * k;
  const cageH = p.cageSize * k;
  const W = CAGE_HALF * cageH;
  const reach = p.ripple * 0.9 * cageH;
  const footR = W * 1.42;
  const sBed = (R + footR * 1.12 + reach * 1.06 + 0.12 * cageH) / 0.9;
  const angle = fx.rand.angle();
  const salt = fx.rand.range(1, 59);
  const rock = calm ? 0.3 : 1;
  const spray = calm ? 0.5 : 1;

  const plans: Plan[] = [];
  for (let i = 0; i < n; i += 1) {
    const th = angle + TAU * i / n;
    const rad = (n > 1 ? R : 0) * (1 + 0.07 * Math.sin(i * 2.3 + salt * 1.7));
    const varScale = 1 + 0.09 * Math.sin(i * 4.1 + salt * 2.3);
    const order = n > 1 ? i / (n - 1) : 0;
    const leanDir = fx.rand.angle();
    const twist = fx.rand.range(-0.5, 0.5);
    plans.push({ x: Math.cos(th) * rad, y: Math.sin(th) * rad, varScale, order, leanDir, twist });
  }
  const sinkAt = (order: number) => (u: number): number => {
    const t = u * DURATION - (WAVE_START + p.stagger * order);
    return ease.smooth(clamp01(t / SINK_DUR));
  };
  const fadeOut = keys([0, 1], [0.9, 1], [0.975, 0], [1, 0]);

  // 1. The sand bed on the floor with a pressed collar, raised lip and expanding ripples around every cage.
  fx.shape(sandBed, {
    name: 'sand', space: 'ground', at: 0, dur: DURATION,
    size: sBed,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    alpha: fadeOut,
    p: {
      count: n, ring: R / sBed, angle, salt,
      foot: footR / sBed, ripple: reach / sBed, moundGrow: 0.42,
      wave: WAVE_START, stagger: p.stagger, sinkDur: SINK_DUR, ripples: 1,
    },
  });

  // 2. The wire mesh cages: solid bars standing on the sand, each tipping slightly and sinking below the floor.
  for (const plan of plans) {
    const e = sinkAt(plan.order);
    const sz = cageH * plan.varScale;
    const drop = p.sinkDepth * sz;
    const tiltAmp = p.tilt * rock;
    const t0 = WAVE_START + p.stagger * plan.order;
    const erodeAt = (u: number): number => ease.in(clamp01((u * DURATION - t0 - SINK_DUR * 0.72) / 0.45));
    fx.mesh({
      name: 'cages', geometry: CAGE_GEOMETRY, at: 0, dur: DURATION,
      size: sz,
      pos: (u: number) => [plan.x, plan.y, -drop * e(u)],
      rot: (u: number) => plan.leanDir + plan.twist * 0.5 * e(u),
      tilt: (u: number) => tiltAmp * leanCurve(e(u)),
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.55, emissive: 0.12,
      erode: erodeAt,
      alpha: fadeOut,
      fallback: {
        shape: cageFront,
        spec: {
          name: 'cages', at: 0, dur: DURATION,
          pos: [plan.x, plan.y + 0.5 * sz],
          size: [FALL_HALF_W * sz, FALL_HALF_H * sz],
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
          alpha: fadeOut,
          p: {
            drop: (u: number) => (0.78 * p.sinkDepth / FALL_HALF_H) * e(u),
            bury: (u: number) => e(u),
            salt,
          },
        },
      },
    });
  }

  // 3. Sand grains kicked up around the sinking cages in every direction, falling back under real gravity.
  const clusterW = 2 * (R + W) + 0.2 * k;
  fx.field({
    name: 'grains', sprite: 'mote', space: 'ground', at: WAVE_START, emit: p.stagger + SINK_DUR * 0.8,
    count: Math.max(1, Math.round(p.grains * n * fx.intensity * (calm ? 0.75 : 1))),
    life: [0.4, 0.72],
    from: { shape: 'box', w: clusterW * 0.85, h: clusterW * 0.85 },
    from3d: { shape: 'box', at: [0, 0, 0.04], w: clusterW, h: clusterW, d: 0.12 },
    tilt: 0.85,
    speed: [1.05 * k * spray, 2.6 * k * spray], gravity: 0, gravityZ: -5.4, drag: 0.9, dragZ: 0.9,
    size: [p.grainSize * k * 0.55, p.grainSize * k * 1.25], aspect: [1, 1.7], rot: [0, TAU], spin: [-9, 9],
    sizeOver: keys([0, 0.35], [0.18, 1], [0.7, 0.85], [1, 0]), alphaOver: (u: number) => 1 - u * u,
    color: ['primary', 'accent', 'core'], glow: 0,
  });

  // 4. Dust puffs shaken loose around the cages, drifting up on a light buoyancy.
  fx.field({
    name: 'dust', sprite: 'puff', space: 'ground', at: WAVE_START + 0.04, emit: p.stagger + SINK_DUR * 0.68,
    count: Math.max(1, Math.round(p.dust * n * fx.intensity * (calm ? 0.7 : 1))),
    life: [0.6, 1.0],
    from: { shape: 'box', w: clusterW * 0.78, h: clusterW * 0.78 },
    from3d: { shape: 'box', at: [0, 0, 0.08], w: clusterW * 0.9, h: clusterW * 0.9, d: 0.2 },
    tilt: 0.6,
    speed: [0.26 * k * spray, 0.85 * k * spray], gravity: 0, gravityZ: 0.42, drag: 2.0, dragZ: 1.5,
    size: [cageH * 0.14, cageH * 0.34], aspect: [1, 1.35], rot: [0, TAU], spin: [-1.3, 1.3],
    sizeOver: keys([0, 0.25], [0.3, 1], [0.72, 0.92], [1, 0]), alphaOver: (u: number) => 0.78 * (1 - u),
    color: ['core', 'primary', 'secondary'], glow: 0,
  });

  fx.sound('sweep', { at: WAVE_START * 0.7, pitch: 0.62, volume: 0.4 });
  for (let i = 0; i < n; i += 1) {
    const ord = n > 1 ? i / (n - 1) : 0;
    fx.sound('heavy', { at: WAVE_START + p.stagger * ord + 0.18, pitch: 0.64 - 0.05 * (i % 3), volume: 0.34 });
  }
  fx.feel({ shake: 0.14 });
  fx.signal('settled', WAVE_START + p.stagger + SINK_DUR);
}

export default defineEffect({
  id: 'earth.mesh-cages-sink',
  title: 'Mesh cages sinking into sand',
  category: 'earth',
  use: 'Place on sandy ground when wire mesh cages tip and settle down into the sand, heaving collars of displaced sand, grains and dust around their bases.',
  find: {
    en: ['mesh cages sinking into sand', 'wire cages sinking in sand', 'cages settling into sand', 'wire baskets buried in sand', 'mesh cages dragged under sand'],
    zh: ['铁丝笼沉入沙地', '网笼陷入沙中', '铁笼沉沙', '沙埋网笼', '金属笼沉入沙里'],
  },
  events: ['land.heavy', 'land'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 3.7,
  kind: 'grains',
  objects: ['cages'],
  elemental: true,
  params: {
    count: { default: 3, min: 1, max: 5, about: 'Number of wire mesh cages pressed into the sand.' },
    spread: { default: 0.82, min: 0.5, max: 1.2, about: 'Radius of the ring of cages across the sand.' },
    cageSize: { default: 1.05, min: 0.7, max: 1.35, about: 'Height of each wire mesh cage in units.' },
    sinkDepth: { default: 0.94, min: 0.55, max: 1.08, about: 'How far each cage sinks below the sand, as a share of its height.' },
    stagger: { default: 0.5, min: 0.15, max: 0.85, about: 'Seconds between the first and the last cage beginning to sink.' },
    tilt: { default: 0.16, min: 0.04, max: 0.26, about: 'Radians each cage tips out of level as it beds down.' },
    grains: { default: 42, min: 14, max: 72, about: 'Sand grains flung up around each cage.' },
    grainSize: { default: 0.085, min: 0.045, max: 0.115, about: 'Half-size of the kicked-up sand grains.' },
    dust: { default: 6, min: 3, max: 12, about: 'Dust puffs shaken up around each cage.' },
    ripple: { default: 0.45, min: 0.2, max: 0.8, about: 'How far the ring of displaced sand spreads outward around each cage.' },
  },
  variants: {
    rustedCages: {
      about: 'Two heavy rust-brown iron cages drive deep and fast into coarse red sand under a thick dust cloud.',
      colors: ['#b06a3c', '#5c3320', '#ffcf87', '#fff0d0'],
      speed: 0.92,
      params: { count: 2, spread: 0.68, cageSize: 1.22, sinkDepth: 0.98, stagger: 0.28, tilt: 0.2, grains: 50, grainSize: 0.09, dust: 10, ripple: 0.55 },
    },
    smallBaskets: {
      about: 'Five small pale wire baskets churn quickly through fine light sand with a wide spray.',
      colors: ['#cfe0ee', '#6f8aa8', '#fff4d8', '#ffffff'],
      speed: 1.15,
      params: { count: 5, spread: 1.15, cageSize: 0.72, sinkDepth: 0.8, stagger: 0.7, tilt: 0.12, grains: 22, grainSize: 0.05, dust: 5, ripple: 0.3 },
    },
    quicksand: {
      about: 'One broad cage is swallowed slowly by a spread of soft quicksand rings.',
      colors: ['#9c8558', '#463823', '#efd893'],
      speed: 0.72,
      params: { count: 1, spread: 0.55, cageSize: 1.32, sinkDepth: 1.05, stagger: 0.2, tilt: 0.22, grains: 68, grainSize: 0.1, dust: 12, ripple: 0.76 },
    },
  },
  build: (fx) => draw(fx, false),
  reduced: (fx) => draw(fx, true),
});
