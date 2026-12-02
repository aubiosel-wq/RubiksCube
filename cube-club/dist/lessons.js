import { invertMoves, parseMoves } from "./cube.js";

function demo(sequence, goalSetup = []) {
  const moves = parseMoves(sequence);
  return {
    orientation: "yellowUp",
    moves,
    setup: [...goalSetup, ...invertMoves(moves)],
  };
}

const insertRight = "U R U' R' U' F' U F";
const insertLeft = "U' L' U L U F U' F'";
const orientEdges = "F R U R' U' F'";
const orientCorners = "R U R' U R U2 R'";
const positionCorners = "R U R' U' R' F R2 U' R' U' R U R' F'";
const cycleEdges = "R U' R U R U R U' R' U' R2";

// Each featured demonstration leaves the cube ready for the next lesson.
const edgeDemo = demo(cycleEdges);
const cornerPositionDemo = demo(positionCorners, edgeDemo.setup);
const yellowFaceDemo = demo(orientCorners, cornerPositionDemo.setup);
const yellowCrossDemo = demo(orientEdges, yellowFaceDemo.setup);
const middleDemo = demo(insertRight, yellowCrossDemo.setup);
const whiteCornerDemo = demo("R U R'", middleDemo.setup);
const whiteCrossDemo = demo("F2", whiteCornerDemo.setup);

export const lessons = [
  {
    id: "white-cross",
    title: "White Cross",
    heading: "Make the white cross",
    summary: "Build a white cross, then check that each edge lines up with the center on its side.",
    intro: "Hold yellow up and white down. Find the four white edges. Each has two stickers.",
    steps: [
      {
        title: "Build a daisy",
        text: "Move the four white edges around the yellow center, with each white sticker facing up.",
      },
      {
        title: "Lift one edge at a time",
        text: "If white faces down, turn its side face twice. If white faces out in the top or bottom layer, turn that face a quarter turn to move it to the middle. From the middle, turn the adjacent face with the other sticker to lift white up.",
      },
      {
        title: "Match each petal and turn twice",
        text: "Turn U to line up a petal’s side color with its center. With that center facing you, do F2. Repeat for each petal to build the white cross underneath.",
      },
    ],
    tip: "Use U to clear the top spot above a face before lifting another edge into it.",
    demoTitle: "Place the last edge",
    demoCaption: "The white–green edge is lined up over the green center. Turn the green face twice to drop it into the white cross.",
    ...whiteCrossDemo,
  },
  {
    id: "white-corners",
    title: "White Corners",
    heading: "Finish the white layer",
    summary: "Slide each white corner between its matching centers to solve the entire bottom layer.",
    intro: "Keep the white cross underneath and yellow on top. A corner has three stickers. Its other two colors tell you which side centers it belongs between.",
    steps: [
      {
        title: "Find the corner’s home",
        text: "Choose a white corner in the top layer. Rotate the whole cube so its destination is the bottom-front-right slot. Then turn U to bring the corner directly above that slot.",
      },
      {
        title: "Follow the white sticker",
        text: "At top-front-right, use R U R′ when white faces right. Use F′ U′ F when white faces front. When white faces up, use R U2 R′ U′ R U R′.",
      },
      {
        title: "Free a corner that’s stuck",
        text: "If a white corner is in the bottom layer in the wrong place or direction, hold it at bottom-front-right and do R U R′. Find it in the top layer, line it up above its real home, and insert it.",
      },
    ],
    tip: "Check the bottom row on all four sides. Each row should match its center when the white layer is finished.",
    demoTitle: "White faces right",
    demoCaption: "The white sticker faces right. The corner sits directly above its slot and goes in with three turns.",
    ...whiteCornerDemo,
    cases: [
      {
        title: "White faces front",
        text: "The white sticker faces you at top-front-right. Use the front face to lower the corner into its slot.",
        ...demo("F' U' F", middleDemo.setup),
      },
      {
        title: "White faces up",
        text: "The white sticker points up. This sequence turns it and inserts it into the same bottom-front-right slot.",
        ...demo("R U2 R' U' R U R'", middleDemo.setup),
      },
    ],
  },
  {
    id: "middle-layer",
    title: "Middle Layer",
    heading: "Solve the middle layer",
    summary: "Move the four middle edges into place while keeping the white layer solved.",
    intro: "Leave yellow up and white down. The middle layer needs the edge pieces that have neither white nor yellow.",
    steps: [
      {
        title: "Line up a top edge",
        text: "Pick a top edge with no yellow. Turn U until the sticker facing you matches its side center. Hold that matching center facing you.",
      },
      {
        title: "Choose left or right",
        text: "Compare the edge’s top sticker with the centers immediately left and right. For right, use U R U′ R′ U′ F′ U F. For left, use U′ L′ U L U F U′ F′.",
      },
      {
        title: "Swap out a misplaced edge",
        text: "If the needed edge is stuck in the middle, insert a top-layer edge into its slot to lift it out. Then line up and insert the freed edge. Repeat until the bottom two rows on every side match their center.",
      },
    ],
    tip: "The first U turn moves the edge away from the slot it’s about to enter. For a slot on the right, that first turn moves the front edge left.",
    demoTitle: "Insert to the right",
    demoCaption: "Green matches the front center. The orange sticker points up, so the edge belongs in the slot on the right.",
    ...middleDemo,
    cases: [
      {
        title: "Insert to the left",
        text: "Green matches the front center. The red sticker points up, so the edge belongs in the slot on the left.",
        ...demo(insertLeft, yellowCrossDemo.setup),
      },
    ],
  },
  {
    id: "yellow-cross",
    title: "Yellow Cross",
    heading: "Make the yellow cross",
    summary: "Turn the four top edges so their yellow stickers face up and form a cross.",
    intro: "Keep yellow on top. Look at the four spots directly beside the yellow center. The corner stickers and the side colors can wait.",
    steps: [
      {
        title: "Find your pattern",
        text: "Two opposite yellow edges make a line. Two neighboring ones make an L. If none face up, you have a dot. If all four edge stickers on top are yellow, you already have a cross.",
      },
      {
        title: "Hold it the right way",
        text: "Hold the line horizontally so its yellow edges are to the left and right. For an L, put the yellow edges at the back and left. Start a dot from any side.",
      },
      {
        title: "Run the sequence and check again",
        text: "Do F R U R′ U′ F′. A dot becomes an L, an L becomes a line, and a line becomes a cross. Check the pattern and adjust your hold before each repeat.",
      },
    ],
    tip: "The cross is ready once the four yellow edges face up. Their side stickers can still be out of place.",
    demoTitle: "From a line",
    demoCaption: "The yellow edges are left and right of the center. One pass forms a cross.",
    ...yellowCrossDemo,
    cases: [
      {
        title: "From an L",
        text: "Start with yellow edges at the back and left. One pass forms a horizontal line and the next pass finishes the cross.",
        ...demo(`${orientEdges} ${orientEdges}`, yellowFaceDemo.setup),
      },
      {
        title: "From a dot",
        text: "A pass forms the L. In this example, U2 puts its edges at the back and left for the next pass.",
        ...demo(`${orientEdges} U2 ${orientEdges} ${orientEdges}`, yellowFaceDemo.setup),
      },
    ],
  },
  {
    id: "yellow-face",
    title: "Yellow Face",
    heading: "Finish the yellow face",
    summary: "Turn the remaining corners so every sticker on the top face is yellow.",
    intro: "With the yellow cross on top, count the corner stickers that face up and are yellow. The count tells you how to hold the cube for the same sequence.",
    steps: [
      {
        title: "Check the yellow corners",
        text: "If one corner faces up, put that corner at top-front-left. If none face up, put a corner with yellow on the left face at top-front-left. If two face up, put a corner with yellow on the front face at top-front-left.",
      },
      {
        title: "Turn the corners",
        text: "Do R U R′ U R U2 R′. Keep the same face toward you until you finish all seven moves.",
      },
      {
        title: "Check and repeat",
        text: "Count the yellow corners again and reposition for the new pattern. Repeat the sequence as needed until all nine top stickers are yellow.",
      },
    ],
    tip: "A corner can face up before its two side colors match the centers. You’ll place those corners in the next lesson.",
    demoTitle: "One yellow corner up",
    demoCaption: "The single yellow corner facing up is at the front left. One pass completes the yellow face in this case.",
    ...yellowFaceDemo,
    cases: [
      {
        title: "No yellow corners up",
        text: "Start with a yellow sticker on the left side of the top-front-left corner. In this example, the first pass puts a single yellow corner up in that same slot.",
        ...demo(`${orientCorners} ${orientCorners}`, cornerPositionDemo.setup),
      },
      {
        title: "Two yellow corners up",
        text: "The top-front-left corner has yellow facing you. After the first pass, check the new pattern and follow the moves to finish turning the corners.",
        ...demo(`${orientCorners} ${orientCorners} U2 ${orientCorners}`, cornerPositionDemo.setup),
      },
    ],
  },
  {
    id: "yellow-corners",
    title: "Yellow Corners",
    heading: "Place the yellow corners",
    summary: "Move the yellow corners so both side stickers line up with their matching centers.",
    intro: "Look for a side face where its two top corner stickers match each other. These matching stickers tell you where to start, even when their center is a different color.",
    steps: [
      {
        title: "Find a matching pair",
        text: "If all four sides have matching pairs, turn U to line them up with the centers and move on. If no side has a pair, run the sequence once from any side. You’ll then have a matching pair.",
      },
      {
        title: "Line up the pair on the left",
        text: "Turn U until the two matching corner stickers line up with their center. Then rotate the whole cube so that face is on your left and yellow stays up.",
      },
      {
        title: "Swap the other two corners",
        text: "Do R U R′ U′ R′ F R2 U′ R′ U′ R U R′ F′. The top corners should now match their side centers. The side edge between each pair can still be out of place.",
      },
    ],
    tip: "Use the two outer stickers on each side’s top row when checking corners. Leave the middle sticker for the final lesson.",
    demoTitle: "Matched corners on the left",
    demoCaption: "The matching corner pair is aligned on the left face. The sequence swaps the two corners on the right.",
    ...cornerPositionDemo,
  },
  {
    id: "yellow-edges",
    title: "Yellow Edges",
    heading: "Place the final edges",
    summary: "Cycle the last three or four edges into place to finish your first solve.",
    intro: "Keep yellow on top. Check the middle sticker of each side’s top row. Once those four stickers match their centers, the cube is solved.",
    steps: [
      {
        title: "Put a solved side at the back",
        text: "If one side already matches from top to bottom, rotate the whole cube to put that side at the back. If every side is solved, you’re done.",
      },
      {
        title: "Cycle the other edges",
        text: "Do R U′ R U R U R U′ R′ U′ R2. This leaves the back edge in place. If the sides still don’t match, keep the same side at the back and do the sequence once more.",
      },
      {
        title: "Create a solved side if needed",
        text: "If no side starts solved, run the sequence once from any angle. Then find the newly solved side, put it at the back, and cycle the remaining edges.",
      },
    ],
    tip: "All six faces should be solid colors at the end. Check the back and bottom as well as the faces you can see.",
    demoTitle: "Cycle three edges",
    demoCaption: "The back face is solved. This pass cycles the other three edges into place.",
    ...edgeDemo,
    cases: [
      {
        title: "Cycle the other direction",
        text: "The same sequence works in either case. Here it takes two passes while the back face stays solved.",
        ...demo(`${cycleEdges} ${cycleEdges}`),
      },
    ],
  },
];

