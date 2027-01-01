// The heart the water girl draws on the create-account page, seen from the front: blue where the blood
// comes back and goes to the lungs, red where it leaves for the body. write.ts draws it with her marker.
import type { Fill } from "./pen.ts";

/** A line she draws, and the colour that comes inside it when she has drawn it. */
export type Piece = { d: string; fill?: Fill; wash?: [string, Fill] };
/** Drawn in a box of 200 by 210 from the top; its place on the wall. */
export const HEART_AT = [0, -256] as const;
export const HEART_MID = [104, 126] as const;

const BODY =
  "M58 72 C30 78 14 104 20 132 C24 156 48 172 74 184 C104 198 138 212 158 201 C184 186 193 138 177 108 C170 94 158 88 142 90";
export const HEART: Piece[] = [
  // the great vein, and the two halves
  { d: "M48 76 C47 54 46 36 46 18" },
  { d: "M46 18 C50 12 63 11 67 16 C63 22 50 23 46 18" },
  {
    d: "M67 18 C66 34 67 50 69 68",
    wash: ["M46 18 L67 18 C66 34 67 50 69 70 L48 76 C47 54 46 36 46 18", "sky"],
  },
  { d: BODY, wash: [`${BODY} L100 80 L58 72`, "rose"] },
  // the aorta over the top, with its three branches
  { d: "M78 76 C72 44 80 16 110 13 C140 11 155 30 155 54" },
  {
    d: "M100 72 C97 50 102 39 113 39 C125 39 130 47 130 59",
    wash: [
      "M78 76 C72 44 80 16 110 13 C140 11 155 30 155 54 L130 59 C130 47 125 39 113 39 C102 39 97 50 100 76 L78 76",
      "red",
    ],
  },
  { d: "M88 23 C87 15 86 8 84 2 C87 -1 92 -1 95 1 C96 7 97 11 98 16" },
  { d: "M108 13 C108 8 107 3 107 -2 C110 -4 115 -4 118 -2 C118 3 118 8 118 13" },
  { d: "M128 16 C129 11 131 6 133 1 C136 0 141 2 143 4 C141 10 139 15 138 20" },
  // the artery to the lungs, across it
  { d: "M94 104 C96 86 106 70 124 62 C138 56 154 56 172 53" },
  {
    d: "M172 53 C177 59 177 70 173 77 C159 77 149 81 141 89 C135 96 131 103 129 112",
    wash: [
      "M94 104 C96 86 106 70 124 62 C138 56 154 56 172 53 C177 59 177 70 173 77 C159 77 149 81 141 89 C135 96 131 103 129 112 C116 116 104 112 94 104",
      "sky",
    ],
  },
  // its own vessels
  { d: "M62 92 C52 108 51 128 58 147 C62 157 68 165 76 170", fill: "red" },
  { d: "M54 130 C67 129 80 134 89 145", fill: "red" },
  { d: "M138 98 C138 122 147 152 151 188", fill: "red" },
  { d: "M140 124 C151 127 160 135 166 147", fill: "red" },
  { d: "M145 152 C135 155 126 162 120 173", fill: "red" },
];
