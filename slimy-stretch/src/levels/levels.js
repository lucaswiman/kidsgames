// All the levels in Slimy Stretch. See src/logic/level.js for the map legend.
//
// type:   'normal'  - reach the exit
//         'collect' - the exit stays locked until every power core (P) is taken (pearls on
//                     the island, honey jars in the forest, amber in Dinosaur Valley...)
//         'escape'  - something is chasing you; reach the exit before it gets you
//         'boss'    - beat the boss (boss: 'crystal' for the crystal robot, 'machine'
//                     for the factory's big machine: R marks its mouth, plus
//                     button: [col, row] and crushers: [col, ...]; 'boxer' for the
//                     robot factory's Boxer Bot: R marks the middle of the giant box,
//                     plus arena: { from: [col, row], to: [col, row] }, the rectangle he
//                     walks around in). A boss level can also have power cores (P) and
//                     an exit (E): then beating the boss gives you the last core, and
//                     you win by walking out of the door with all of them.
// dark:   only the area around the slime and glowing crystals can be seen
// hint:   text shown at the start of the level
// chaser: for escape levels. kind 'rise' = rising water/lava, 'roll' = rolling snowball,
//         'wall' = the computer's firewall, a wall of fire sweeping sideways across the
//         whole level: { kind: 'wall', dir: 1, delay, speed } (dir 1 comes in from the
//         left edge, -1 from the right; speed in pixels per second)
//         'bear' = the toy box's GIANT teddy bear, as tall as the whole level, that a
//         kid's hand walks in from the left edge one step at a time: { kind: 'bear',
//         delay, speed } (speed is how far it goes each second, on average)
//         'collapse' = the pyramid caving in: falling ceiling and rubble coming down from
//         the top of the level: { kind: 'collapse', delay, speed }
// wind:   gusts that push the end you're dragging: { every, gust, strength, dir }
//         (a gust every `every` seconds, lasting `gust` seconds; dir 1 = right, -1 = left).
//         The wind also pulls kites (k) along; they sink slowly while it's calm.
// boxItems: what's inside each metal box (M), in reading order
// boulderEvery: seconds between boulders from each ceiling crack (O), default 4.5
// claws:  crane claws { row, from, to, drop, nice, speed } (see the Warehouse levels)
// waves:  waves washing over the sand (z): { every, from: 'left' | 'right', offset }
//         (a wave every `every` seconds, coming in from the ocean on that side)
// gulls:  seagulls { from, to, drop: [col, row], nice } that fly between columns
//         `from` and `to`. Nice ones carry you to `drop`; mean ones eat you and
//         barf you up at half size, with 2 blobs of you left at random blobSpots.
// blobSpots: [col, row] spots where a seagull's leftover blobs of slime can turn up
// vines:  hanging vines { at: [col, row], length } that swing from the top of the
//         empty cell `at` (just under a branch), `length` tiles long. Touch the
//         bottom to grab on, drag sideways to swing, let go to fly off.
// ziplines: { from: [col, row], to: [col, row] } cables. The handle starts at
//         `from`; grab it and it zooms you to `to` and drops you there.
// logs:   floating logs { row, from, to, speed } on the river (W) in row `row`,
//         floating back and forth between columns `from` and `to` (2 tiles
//         wide; speed in pixels per second, default 60). Land on one to ride it.
// slimeMachines: { at: [col, row], shot: 'left' | 'right', platform: { from, to, width } }
//         a slime machine (N): a blob shot into its `shot` side moves its
//         platform (n blocks) from `from` to `to`. Climb in the other side to
//         get the blob back.
// balloons: hot air balloons { path: [[col, row], ...] }. The basket waits at the
//         first point; touch it to climb in, and it floats along the path and
//         drops you off at the last point, then floats back empty.
// rainbows: rainbow slides { from: [col, row], to: [col, row] }. Touch the
//         `from` end and you zoom along the rainbow and get dropped at `to`.
// islands: floating islands { from: [col, row], to: [col, row], width, speed }
//         that float back and forth between `from` and `to` (where their left
//         tile is; sideways or up and down). `width` tiles wide (default 3);
//         speed in pixels per second (default 55). Anything stuck on top rides along.
// teleporters: pairs of teleporter pads { a: [col, row], b: [col, row] } (in empty
//         cells). Touch one pad and the whole slime pops out of the other one.
// elevators: space elevators { col, from, to, width, speed } that go up and down a
//         shaft between rows `from` and `to`, with their left tile in column `col`
//         (`width` tiles wide, default 2; speed default 70). Anything stuck on top rides
//         along (they're floating islands that only go up and down).
// zeroG:  zero gravity zones { from: [col, row], to: [col, row] } (the corners of a
//         rectangle). Loose in one, the slime floats in a straight line until it bumps
//         into something and sticks; letting go of a stretch in the air floats you off
//         that way.
// asteroids: asteroid lanes { row, dir, every, offset, speed }. Every `every` seconds
//         (default 5) an asteroid flies in along row `row` from the left edge (dir 1) or
//         the right edge (dir -1), after the edge blinks for a second, until it smashes
//         into a wall. The edge of that row must be open. speed default 260.
// ufos:   UFOs { row, from, to, drop: [col, row], speed } that fly back and forth in row
//         `row` between columns `from` and `to`. Every few seconds the tractor beam
//         flickers, then shines straight down; it carries a slime it catches off to
//         `drop` (somewhere annoying, never deadly) and drops it there.
// boosters: which way each rocket booster (+) points, in reading order: 'up', 'down',
//         'left', 'right', 'up-left', 'up-right', 'down-left' or 'down-right' (default 'up').
// iceWalls: for King Claw, rectangles { from: [col, row], to: [col, row] } of walls that
//         turn to slippery ice when his last phase starts.
// furniture: haunted furniture { kind, at: [col, row], to: [col, row], speed, pause } that
//         slides back and forth between `at` and `to` (its top-left tile), stopping for
//         `pause` seconds at each end (default 2; speed default 80). kind is 'chair'
//         (1 tile), 'table' (2 tiles wide) or 'wardrobe' (2 tiles tall). Its path must be
//         empty. Bumping into you while it moves, it shoves you and knocks you loose (it
//         never hurts); stick to it while it's stopped and it carries you along.
// dumbwaiters: little elevators in the walls { col, from, to, width, speed } that go up
//         and down a shaft between rows `from` and `to` (like space elevators, but 1 tile
//         wide by default; speed default 60). Anything stuck on top rides along.
// bookcases: pairs of secret bookcases { a: [col, row], b: [col, row] } (in empty cells
//         on the floor; each is drawn 2 tiles tall, up from that cell). Touch one and it
//         spins you around and out of the other one, like a teleporter.
// chandeliers: chandeliers { at: [col, row], length } that hang from the top of the empty
//         cell `at` (just under the ceiling), `length` tiles long. They swing just like
//         vines: touch the bottom to grab on, drag sideways to swing, let go to fly off.
// popups: pop-up windows { at: [col, row], width, open, closed, offset } inside the
//         computer: a platform `width` tiles wide (default 3) starting at `at` that's open
//         (solid and sticky) for `open` seconds (default 4, shaking for the last second),
//         then closed for `closed` seconds (default 3). `offset` shifts its timer.
// circuitTimings: how long each electric circuit (a run of ; cells side by side, in
//         reading order) stays quiet between zaps: { quiet, offset } (default quiet 3;
//         each circuit lights up for 1 second, then zaps for 1 second).
// cables: { a: [col, row], b: [col, row], path: [[col, row], ...] } cables with a plug at
//         each end (in empty cells). Touch either plug and you zoom along the cable,
//         through its `path` bends, and drop out of the other plug.
// cursors: giant mouse cursors { from: [col, row], to: [col, row], drop: [col, row],
//         speed } whose tip swoops back and forth between `from` and `to`. Touch the tip
//         and it grabs you and drags you to `drop` (like a nice crane claw).
// copyPads: copy-paste pads { copy: [col, row], paste: [col, row] } (in empty cells on
//         the floor). Touch the copy pad and a copy of you pops out of the paste pad: you
//         move the copy, and the old you stays behind. Eat the old you with your tongue
//         to grow double size (see logic/sizes.js). Each pair works once per life.
// arms:   for each robot arm ((), in reading order, which way it tosses you:
//         { toss: 'up-left', speed } (a direction like boosters use, default 'up';
//         speed default 750). A toss must land you somewhere safe: it's a setback.
// springs: which way each spring pad (,) points, in reading order, like boosters
//         (default 'up').
// sparkTimings: how long each welding torch (", in reading order) stays quiet between
//         showers: { quiet, offset } (default quiet 2; each torch glows for 1 second,
//         then showers sparks for 1.5 seconds).
// tubes:  pneumatic tubes { a: [col, row], b: [col, row], path: [[col, row], ...] } with an
//         open end at `a` and `b` (in empty cells). Touch either end and it sucks you in,
//         whooshes you through its `path` bends and shoots you out of the other end.
// lifts:  factory lifts { col, from, to, width, speed } that go up and down a shaft between
//         rows `from` and `to`, like space elevators (2 tiles wide, speed 70 by default).
// helpers: robot helpers { at: [col, row], to, speed } that walk back and forth along the
//         floor between `at` and column `to` (speed default 50). Stick to the top of one and
//         it carries you along. Their path must be empty, with a floor under it.
// jacks:  which way each jack-in-the-box (7, in reading order) launches you, like boosters
//         (default 'up'). A launch must land you somewhere you can stick.
// towers: towers of toy blocks { at: [col, row], height, fall } standing `height` blocks
//         tall (default 4) up from their bottom block at `at`, in cells that are empty in the
//         map, on a floor. They're solid but not sticky. Bump one and it topples over to its
//         `fall` side ('left' or 'right', default 'right'; draw it leaning that way): the
//         bottom block stays, and the k-th block above it lands k columns over, on top of
//         whatever is there. Falling blocks hurt; landed ones are sticky blocks, and stay
//         toppled even after you die. They must never bury anything.
// balls:  bouncy balls { at: [col, row], height, dir, speed } that bounce `height` tiles high
//         (default 3) off every floor, going right (dir 1, the default) or left (dir -1) at
//         `speed` (default 90) and bouncing off walls. They knock you away, but never hurt.
// trains: toy trains { at: [col, row], to, length, speed } that chug back and forth along a
//         track on the floor between `at` (where the back of the train starts) and column
//         `to` (`length` tiles long, default 3; speed default 75). Ride on the roof; standing
//         in front of one while it's moving, you get run over. The whole track must be empty,
//         with a floor under it.
// woodpeckers: woodpeckers { holes: [[col, row], ...] } that peck holes in smooth tree trunks
//         (ice, I, which the forest draws as birch bark). It dozes by the first hole until the
//         slime comes close, then pecks the holes in order (from a side of the trunk that's
//         open), flying from one to the next. Each hole makes that cell sticky, for good.
// mushrooms: giant mushrooms { at: [col, row], width } with a cap `width` tiles wide (default 3)
//         starting at `at`, in empty cells. The cap is solid and sticky, and bounces you up
//         high like a hammock when you land on top (the stalk under it is just for looks).
// hollowLogs: hollow logs { at: [col, row], length } lying on their side, `length` tiles long
//         (default 4): the hollow inside is row `row`, starting at column `col`, and the bark
//         is the row above and the row below (all empty cells in the map; a token or honey jar
//         can be inside). The bark is solid and sticky; squeeze through the inside like a
//         tunnel. Bees can't follow you in there.
// rollingLogs: rolling logs { at: [col, row], to, speed } that roll back and forth along the
//         floor between `at` and column `to` (speed default 90), stopping for a moment at each
//         end. They hurt if they run you over (not while they're stopped). The path must be
//         empty, with a floor under it.
// leafPiles: leaf piles { at: [col, row], width } covering `width` cells (default 2) of row
//         `row`, on the ground. Over empty cells (or a token) it's safe: not solid, but you
//         sink in and stick. Over water (W) it hides the water, which still hurts, but those
//         piles look soggy and sparkle a little, and stay uncovered once you find one. A pile
//         covers one or the other, never both.
// squirrels: squirrels { at: [col, row], to } sitting on a branch (a one-way platform just
//         under `at`). When you're below, one scampers along its branch (between `at` and
//         column `to`) to get over you, holds up an acorn (or a pinecone) and drops it. They
//         hurt.
// hives:  beehives { at: [col, row] } hanging from a branch or ledge just above cell `at`. Come
//         too close and they buzz, then the bees chase you (they hurt if they catch you) until
//         you get far enough away, hide in a hollow log, or they get tired; then they fly home
//         and rest. In the forest, collect levels have you collect honey jars (P).
// burners: stove burners { at: [col, row], width, on, off, offset } on a stove top: `width` cells
//         (default 2) of row `row`, empty cells over a floor. Each is off for `off` seconds
//         (default 3; it glows orange for the last second, as a warning), then hot for `on`
//         seconds (default 2). Hot flames hurt. Burners take turns unless `offset` says otherwise.
// blenders: blenders and mixers { at: [col, row], kind: 'blender' | 'mixer', idle, whirl, offset }
//         standing on a counter in empty cell `at` (and the one above it, for the jar). Each rests
//         `idle` seconds (default 3), rattles for 1, then whirls for `whirl` (default 3): it pulls
//         on you (gently far away, harder up close; you can always stretch away) and getting
//         sucked right in hurts.
// rollingPins: rolling pins { at: [col, row], to, speed } that roll back and forth along a counter
//         between `at` and column `to` (speed default 100), stopping for a moment at each end.
//         They flatten you if they roll over you (not while they're stopped). The path must be
//         empty, with a counter under it.
// faucets: faucets { at: [col, row], on, off, offset, fill } hanging from whatever is above the
//         empty cell `at`. Off for `off` seconds (default 4, dripping for the last bit as a
//         warning), then pouring for `on` (default 3): the water falls straight down into the
//         sink below (a run of water cells, W, with walls on both sides), which fills up `fill`
//         tiles (default 1) and drains again when it's off. The stream and the water hurt.
// toasters: toasters { at: [col, row], dir, toast: [col, row], width } on a counter in empty cell
//         `at`. Touch one and it pops: it launches you `dir` (like boosters, default 'up'; it must
//         land you somewhere you stick), and its toast flies out and lands as a sticky platform
//         in the `width` (default 2) empty cells starting at `toast`, for good.
// fridges: fridges { from: [col, row], to: [col, row], door: 'left' | 'right', open, closed, offset }:
//         the inside of the fridge (its shelves are ice walls, I). The doorway is the column just
//         outside it on the `door` side (empty cells): the door swings shut there for `closed`
//         seconds (default 3), after rattling for a moment, then open for `open` (default 4). It
//         waits while you're in the doorway, so it never shuts on you.
//         In the kitchen, collect levels have you collect golden eggs (P). The boss is
//         boss: 'bombird', the Fried Bombird: R marks its middle (it flies from side to side of
//         its arena at that height), plus arena: { from: [col, row], to: [col, row],
//         drop: [col, row] }: it crashes onto the arena's floor when you get into its frying
//         pan, and you're dropped back at `drop`.
// mummies: mummies { at: [col, row], to, speed, toss } that shuffle back and forth along the
//         floor between `at` and column `to` (speed default 32; 2 empty cells tall). If one grabs
//         you it lifts you up and THROWS you (it never hurts): back the way you came ('left' or
//         'right'), or `toss` (a direction like boosters use). Every throw must land you
//         somewhere you stick. Then it stands there dizzy for a moment.
// scarabs: scarab beetles { at: [col, row], to } that scuttle about on the floor between `at`
//         and column `to`. They never hurt and never chase you: they run away, and hide in a
//         crack when they can't run any farther.
// rollingBoulders: { path: [[col, row], ...], every, offset, speed } boulders that rumble for a
//         second, then roll along `path` (cells in a straight line from one to the next, along
//         floors and down drops; the boulder sits on the floor of each cell) and smash at the
//         end, where there must be something under it. A new one every `every` seconds (default
//         5; speed default 140). They hurt.
// darts:  dart traps { at: [col, row], dir, range }: a hole in the wall cell `at` that shoots darts
//         `dir` ('left', 'right', 'up' or 'down') along the open cells in front of it (up to
//         `range` tiles, default 8). When you pass in front, it clicks and glows red for a moment,
//         then shoots; then it reloads. Darts hurt.
// sandfalls: sandfalls { at: [col, row], on, off, offset } pouring from the ceiling just above the
//         empty cell `at` down to the floor: off for `off` seconds (default 3, trickling for the
//         last second as a warning), then pouring for `on` (default 2.5). The sand hurts and pushes
//         you down. Sandfalls take turns unless `offset` says otherwise.
// secretDoors: secret doors { from: [col, row], to: [col, row], button: [col, row] } (or `lever`
//         instead of `button`): a rectangle of walls (#) in the map that slides up into the
//         ceiling, for good, when you touch the button (in an empty cell on a floor) or the lever
//         (in an empty cell beside a wall).
// stoneBlocks: sliding stone blocks { from: [col, row], to: [col, row], width, speed } that slide
//         back and forth like floating islands (2 tiles wide and slow by default).
//         In the pyramid, lava is torch fire, water is an underground oasis, and the escape level
//         has chaser kind 'collapse': the ceiling caves in from the top of the level, moving down
//         { kind: 'collapse', delay, speed } (speed in pixels per second).
// tarPits: tar pits { at: [col, row], width, depth } filling `width` cells (default 3) of row `row`,
//         and `depth` rows (default 1) down from there, with sticky black tar (empty cells in the
//         map, usually a dip in the ground). Stick to the tar and it holds you still for 2
//         seconds; then you can stretch again, but only half as far while you're still in it. It
//         never hurts.
// geysers: geysers { at: [col, row], on, off, offset, speed } in a hole in the ground at the bottom
//         of the empty cell `at` (on a floor). Each rests `off` seconds (default 3; bubbling and
//         steaming for the last second, as a warning), then blasts hot water straight up for `on`
//         seconds (default 1.5), launching you up (speed default 950, like a steam vent). It never
//         hurts. Every blast must land you somewhere you stick. Geysers take turns unless
//         `offset` says otherwise.
// stompers: stomping dinosaurs { at: [col, row], to, speed } that walk back and forth along the
//         floor between `at` and column `to` (speed default 45), stopping for a moment at each
//         end. They need 3 empty cells of headroom. Their feet hurt if they step on you (not while
//         they're stopped), and every footstep shakes the screen (that's just for show).
// longNecks: long-neck dinosaurs { at: [col, row], to, width, speed }: friendly rides that walk
//         back and forth (speed default 40). Their back is a floating island `width` tiles wide
//         (default 3) in row `row`, with its left end going between columns `col` and `to`; their
//         legs reach down to the floor (or wade into water) 1 to 3 rows below. The back's path and
//         the cells under it must be empty. Stick to the back and ride along; walk under them, too.
// ferns:  giant ferns { at: [col, row], width, dir }: a big leaf `width` cells wide (default 2) in
//         row `row` from `at` (empty cells), on a stalk growing up from below. The leaf is a one-way
//         platform: sit on it and it bends down, then springs back and flings you `dir` (a direction
//         like boosters use, default 'up'). It never hurts. Every fling must land you somewhere you
//         stick.
//         In Dinosaur Valley, slippery walls (I) are shiny black obsidian (volcanic glass), lava is
//         from the volcano, and collect levels have you collect chunks of amber (P).
// drawbridges: castle drawbridges { at: [col, row], length, dir, down, up, offset, lever }: a heavy
//         wooden bridge hinged at cell `at`, by the wall on the side away from `dir` ('right' or
//         'left', default 'right'). Down, it's `length` cells (default 4) of row `row` going `dir`
//         from `at` (usually over a moat); up, it stands against that wall: `length` cells of
//         column `col`, up from `at` (blocking the gateway). All those cells are empty in the map.
//         On a timer it's down for `down` seconds (default 4; its chains rattle for the last
//         second, as a warning), swings up, stays up for `up` (default 3) and comes back down.
//         With a `lever` ([col, row], an empty cell beside a wall) it starts up, and pulling the
//         lever sends it down (and pulling it again, back up). It's sticky, and it HURTS if it
//         swings up into you (sitting on it, or standing in the gateway).
// catapults: catapults { at: [col, row], dir, speed } standing on the floor in empty cell `at`. Touch
//         one and it loads you into its bucket, then flings you `dir` (a direction like boosters
//         use, default 'up-right') at `speed` (default 950): you stick to the first sticky thing you
//         hit, and it must land you somewhere you stick. With `boulder: true` it throws a boulder
//         that way every `every` seconds instead (default 4; it cranks back with the boulder loaded
//         for a second first, as a warning; `offset` shifts its timer). Boulders hurt.
// portcullises: portcullis gates { at: [col, row], height, up, down, offset }: a spiked iron gate in
//         column `col`, hanging from the ceiling just above `at` (its top cell), `height` cells tall
//         (default 2) down to the floor (empty cells in the map). Up for `up` seconds (default 3.5;
//         it rattles and drops a little for the last second, as a warning), then it SLAMS down and
//         stays down for `down` (default 2.5; solid, NOT sticky), then cranks back up. It hurts if
//         it slams down on you.
// axes:   swinging axes and maces { at: [col, row], length, kind, swing, period, offset } hanging from
//         the top of the empty cell `at` (just under the ceiling) on a pole `length` tiles long
//         (default 2.5), with an axe blade (kind 'axe', the default) or a spiky ball ('mace') on the
//         end, swinging `swing` radians each way (default 1), there and back every `period`
//         seconds (default 3). The blade (or ball) hurts.
//         In the castle, moats are water (W), slippery walls (I) are polished marble, and boss
//         levels have you collect crown jewels (P). The boss is boss: 'dragon', the Dragon: R
//         marks his middle (he flies from side to side of his arena at that height), plus
//         arena: { from: [col, row], to: [col, row] }, whose bottom is its floor. Land on him with
//         a catapult (his body is solid and sticky) and whack his belly. Dumbwaiters work just
//         like in the haunted house.

export const WORLDS = [
  { id: 'lab', name: 'The Lab', theme: 'lab' },
  { id: 'tundra', name: 'The Tundra', theme: 'tundra' },
  { id: 'volcano', name: 'The Volcano', theme: 'volcano' },
  { id: 'canyon', name: 'The Canyon', theme: 'canyon' },
  { id: 'warehouse', name: 'The Warehouse', theme: 'warehouse' },
  { id: 'cave', name: 'The Cave', theme: 'cave' },
  { id: 'island', name: 'The Island', theme: 'island' },
  { id: 'jungle', name: 'The Jungle', theme: 'jungle' },
  { id: 'factory', name: 'The Factory', theme: 'factory' },
  { id: 'sky', name: 'Sky City', theme: 'sky' },
  { id: 'space', name: 'Outer Space', theme: 'space' },
  { id: 'candy', name: 'Candyland', theme: 'candy' },
  { id: 'haunted', name: 'The Haunted House', theme: 'haunted' },
  { id: 'computer', name: 'Inside the Computer', theme: 'computer' },
  { id: 'robots', name: 'The Robot Factory', theme: 'robots' },
  { id: 'toys', name: 'The Toy Box', theme: 'toys' },
  { id: 'forest', name: 'The Forest', theme: 'forest' },
  { id: 'kitchen', name: 'The Kitchen', theme: 'kitchen' },
  { id: 'pyramid', name: 'The Pyramid', theme: 'pyramid' },
  { id: 'dino', name: 'Dinosaur Valley', theme: 'dino' },
  { id: 'castle', name: 'The Castle', theme: 'castle' },
];

export const LEVELS = [
  // ---------------------------------------------------------------- THE LAB
  {
    id: '1-1',
    world: 'lab',
    name: 'Wake Up, Slime!',
    type: 'normal',
    hint: 'Drag the slime to stretch. Let go on a wall to stick!',
    map: [
      '##########################',
      '#........................#',
      '#........................#',
      '#..................T...E.#',
      '#................#########',
      '#................#########',
      '#.......T........#########',
      '#................#########',
      '#...........##############',
      '#...........##############',
      '#..S.....^^.##############',
      '##########################',
    ],
  },
  {
    id: '1-2',
    world: 'lab',
    name: 'Laser Lab',
    type: 'normal',
    hint: 'Lasers blink on and off. Wait for them to turn off!',
    laserTimings: [
      { on: 1.5, off: 2 },
      { on: 1.5, off: 2, offset: 1.5 },
    ],
    map: [
      '##############################',
      '#............................#',
      '#............................#',
      '#............................#',
      '#.....d..........d........E..#',
      '#......................#######',
      '#.....................########',
      '#........T........T...########',
      '#.....................########',
      '#...........C.........########',
      '#..S.....#######......########',
      '######WWW#######WWW###########',
      '##############################',
    ],
  },
  {
    id: '1-3',
    world: 'lab',
    name: 'Power Up',
    type: 'collect',
    hint: 'Grab all the power cores to open the door!',
    laserTimings: [{ on: 2, off: 2 }],
    map: [
      '############################',
      '#..........................#',
      '#..P...................T...#',
      '#######..........###########',
      '#..........................#',
      '#..........................#',
      '#..........#####...........#',
      '#..........................#',
      '#.T....................P...#',
      '#########...........########',
      '#..........................#',
      '#..........................#',
      '#r..........P..............#',
      '#..........###.............#',
      '#..S.......###.....C.....E.#',
      '############################',
    ],
  },
  {
    id: '1-4',
    world: 'lab',
    name: 'Flood!',
    type: 'escape',
    hint: 'The lab is flooding! Climb to the top, fast!',
    chaser: { kind: 'rise', fluid: 'water', delay: 4, speed: 26 },
    map: [
      '################',
      '#.......E......#',
      '#....#######...#',
      '#..............#',
      '#..............#',
      '#.......T......#',
      '###.........####',
      '#..............#',
      '#..............#',
      '#.....####.....#',
      '#..............#',
      '#..............#',
      '####........####',
      '#..............#',
      '#..T...........#',
      '#.......########',
      '#..............#',
      '#..............#',
      '######.........#',
      '#..............#',
      '#..............#',
      '#.......##.....#',
      '#..............#',
      '#..S...........#',
      '################',
    ],
  },

  // ------------------------------------------------------------- THE TUNDRA
  {
    id: '2-1',
    world: 'tundra',
    name: 'Slippery Slope',
    type: 'normal',
    hint: "Blue ice is too slippery. You can't stick to it!",
    map: [
      '##########################',
      '#........................#',
      '#..................T..E..#',
      '#...............##########',
      '#...............I#########',
      '#...............I#########',
      '#.......T.......I#########',
      '#IIIIIIII.......I#########',
      '#.........######I#########',
      '#.........#..............#',
      '#..S......#..............#',
      '#IIIIII####..............#',
      '##########################',
    ],
  },
  {
    id: '2-2',
    world: 'tundra',
    name: 'Ice Cores',
    type: 'collect',
    hint: 'Find all the power cores hidden in the ice!',
    map: [
      '##############################',
      '#..P.........................#',
      '#IIIII..............IIIII..P.#',
      '#....I..............I........#',
      '#....I..............I........#',
      '#....I.......T......I........#',
      '#....####........####........#',
      '#............................#',
      '#............................#',
      '#..T.....II#......#II..C.....#',
      '#####....I..........I..#######',
      '#........I...P......I........#',
      '#........I..........I........#',
      '#..S.....############.....E..#',
      '#IIIIIIII############IIIII####',
      '##############################',
    ],
  },
  {
    id: '2-3',
    world: 'tundra',
    name: 'Snowball!',
    type: 'escape',
    hint: 'A giant snowball is coming! Go right, quick!',
    chaser: { kind: 'roll', delay: 3, speed: 40, row: 8, radius: 4 },
    map: [
      '####################################################',
      '#..................................................#',
      '#..................................................#',
      '#..................................................#',
      '#..................................................#',
      '#............T.....................T...............#',
      '#...............................................E..#',
      '#...............................................####',
      '#..S.....................................C....######',
      '###########IIIIIII#########WWW####IIIIII############',
      '####################################################',
    ],
  },
  {
    id: '2-4',
    world: 'tundra',
    name: 'Frozen Tower',
    type: 'normal',
    hint: 'Climb the frozen tower. Watch out for icy water!',
    laserTimings: [{ on: 2, off: 2.5 }],
    map: [
      '####################',
      '#..........E.......#',
      '#....###########...#',
      '#..................#',
      '#..................#',
      '#..T...........#...#',
      '#IIIIII........#...#',
      '#..............#...#',
      '#..............#...#',
      '#.........C....#...#',
      '#....###########...#',
      '#..................#',
      '#..................l',
      '#..................#',
      '#......IIIIIII.....#',
      '#..................#',
      '#................T.#',
      '#..................#',
      '#..S.......WWW.....#',
      '####################',
    ],
  },

  // ------------------------------------------------------------ THE VOLCANO
  {
    id: '3-1',
    world: 'volcano',
    name: 'Hot Feet',
    type: 'normal',
    hint: "Don't touch the lava! The spikes are fine though.",
    map: [
      '##################################',
      '#................................#',
      '#................................#',
      '#..............T.................#',
      '#.........................E......#',
      '#..............#.......#######...#',
      '#..............#.................#',
      '#.....T........#.................#',
      '#..............#.........^^^.....#',
      '#..S....^^^....#.....C...###.....#',
      '#######LLLLLL######LLLLLLLLLLL####',
      '##################################',
    ],
  },
  {
    id: '3-2',
    world: 'volcano',
    name: 'Core Meltdown',
    type: 'collect',
    hint: 'Collect the power cores before you leave!',
    laserTimings: [
      { on: 1.5, off: 2 },
      { on: 1.5, off: 2, offset: 1.7 },
    ],
    map: [
      '##############################',
      '#............................#',
      '#..P...............d.........#',
      '######.......................#',
      '#............................#',
      '#..........#######.......P...#',
      '#........................#####',
      '#...T........................#',
      '#####....................T...#',
      '#.............d..............#',
      '#............................#',
      '#..S.......C.........P.....E.#',
      '######LLL#######LLL###########',
      '##############################',
    ],
  },
  {
    id: '3-3',
    world: 'volcano',
    name: 'Eruption!',
    type: 'escape',
    hint: 'The volcano is erupting! Climb out before the lava gets you!',
    chaser: { kind: 'rise', fluid: 'lava', delay: 4, speed: 24 },
    map: [
      '##################',
      '#........E.......#',
      '#....#########...#',
      '#................#',
      '#................#',
      '#..T.............#',
      '#######....#######',
      '#................#',
      '#................#',
      '#...........T....#',
      '#..#####.........#',
      '#................#',
      '#................#',
      '#.......#####....#',
      '#................#',
      '#................#',
      '####.........#####',
      '#................#',
      '#................#',
      '#......^^^.......#',
      '#.....#####......#',
      '#................#',
      '#..S.............#',
      '##################',
    ],
  },
  {
    id: '3-4',
    world: 'volcano',
    name: 'Robot Boss',
    type: 'boss',
    hint: 'Grab a bomb, then flick your finger to throw it at the robot!',
    map: [
      '#####################',
      '#...................#',
      '#...................#',
      '#...................#',
      '#...................#',
      '#..####.............#',
      '#...................#',
      '#...................#',
      '#..........####.....#',
      '#...................#',
      '#...................#',
      '#...................#',
      '#...................#',
      '#...................#',
      '#..S............R...#',
      '#####################',
    ],
  },
  // ------------------------------------------------------------- THE CANYON
  {
    id: '4-1',
    world: 'canyon',
    name: 'Crumbly Cliffs',
    type: 'normal',
    hint: 'Cracked rocks crumble 3 seconds after you stick to them. Keep moving! Watch out for falling boulders.',
    map: [
      '##########O#########O#########O#########',
      '#......................................#',
      '#......................................#',
      '#................T.....................#',
      '#......................................#',
      '#......XXX...XXX...XXX...XXX...........#',
      '#......................................#',
      '#......................................#',
      '#..S.........................#..C....E.#',
      '####WWWWWWWWWWWWWWWWWWWWWWWWW###########',
      '########################################',
    ],
  },
  {
    id: '4-2',
    world: 'canyon',
    name: 'Key to the Canyon',
    type: 'normal',
    hint: 'Tap 👅 then drag to stick out your tongue and eat a metal box. Bring the red key to the red laser gate!',
    // What's inside each metal box, in reading order.
    boxItems: [null, null, null, 'token', null, null, null],
    map: [
      '##############################',
      '#.......M.......a............#',
      '#.1.....M.......a............#',
      '#####...M.......a.....T......#',
      '#.......M.......a............#',
      '#.......M.......a............#',
      '#.......M.......a............#',
      '#..S....M...T...a.........E..#',
      '##############################',
    ],
  },
  {
    id: '4-3',
    world: 'canyon',
    name: 'Windy Mesa',
    type: 'collect',
    hint: 'Wind gusts push your slime around. Find all 3 power cores. Some are hidden in boxes!',
    // A gust every 5 seconds that lasts 2 seconds and blows to the right.
    wind: { every: 5, gust: 2, strength: 90, dir: 1 },
    // What's inside each metal box, in reading order.
    boxItems: ['key-blue', 'core'],
    map: [
      '##########################',
      '#........................#',
      '#.P...................M..#',
      '#####............#########',
      '#........................#',
      '#........................#',
      '#.......####.............#',
      '#........................#',
      '#..................#######',
      '#..................b..P..#',
      '#..................#######',
      '#.....M..................#',
      '#..S.............C.....E.#',
      '##########################',
    ],
  },
  {
    id: '4-4',
    world: 'canyon',
    name: 'Rockslide!',
    type: 'escape',
    hint: 'Rockslide and flood! Climb to the top before the water gets you!',
    chaser: { kind: 'rise', fluid: 'water', delay: 4, speed: 24 },
    map: [
      '#######O####O#####',
      '#.......E........#',
      '#....#######.....#',
      '#................#',
      '#................#',
      '#..XXX......XXX..#',
      '#................#',
      '#................#',
      '#####.......######',
      '#................#',
      '#........T.......#',
      '#...XXXX.........#',
      '#................#',
      '#................#',
      '#.........####...#',
      '#................#',
      '#................#',
      '###.....XXX......#',
      '#................#',
      '#................#',
      '#.....####.......#',
      '#................#',
      '#..S.............#',
      '##################',
    ],
  },
  // ---------------------------------------------------------- THE WAREHOUSE
  {
    id: '5-1',
    world: 'warehouse',
    name: 'Box Maze',
    type: 'normal',
    hint: 'Eat boxes for tokens, but watch out: some hide bombs that make your tongue too sore to use for 10 seconds! Belts carry you along.',
    // What's inside each metal box, in reading order.
    boxItems: [
      null,
      'token',
      null,
      null,
      'bomb',
      null,
      null,
      null,
      'bomb',
      null,
      null,
      null,
      null,
      'token',
      null,
      null,
      'bomb',
      null,
      null,
      null,
      null,
      null,
      'bomb',
      null,
      null,
      null,
      null,
      'token',
      null,
      null,
    ],
    map: [
      '##############################',
      '#............................#',
      '#.T........................E.#',
      '#######........--------#######',
      '#............................#',
      '#............................#',
      '#.....MMM...........MMM......#',
      '#.....MMM....T......MMM......#',
      '#.....MMM---------..MMM......#',
      '#.....MMM...........MMM......#',
      '#..S..MMM...........MMM......#',
      '############>>>>>>############',
    ],
  },
  {
    id: '5-2',
    world: 'warehouse',
    name: 'Cannonball',
    type: 'normal',
    hint: 'Stretch into a cannon to climb in. Drag to aim, then let go to FIRE!',
    map: [
      '#####IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII#',
      '#.....................................#',
      '#.....................................#',
      '#.................T...................#',
      '#.....................................#',
      '#.....................................#',
      '#.....................................#',
      '#.....................................#',
      '#..S.U...............###....U.......E.#',
      '#######WWWWWWWWWWWWWW###....###########',
      '#######WWWWWWWWWWWWWW###....###########',
    ],
  },
  {
    id: '5-3',
    world: 'warehouse',
    name: 'Claw Machine',
    type: 'collect',
    hint: 'Claws with a green base are nice. Red ones are mean! Find all 3 power cores.',
    // What's inside each metal box, in reading order.
    boxItems: ['core'],
    // Crane claws: they run along the ceiling track in `row` from column `from` to `to`.
    // If they grab you they carry you to column `drop` and let go. nice = green base.
    claws: [
      { row: 0, from: 4, to: 9, drop: 12, nice: true },
      { row: 0, from: 15, to: 21, drop: 18, nice: false, speed: 70 },
    ],
    map: [
      '##############################',
      '#.P..........................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#..........U.P...............#',
      '#..........###..........M....#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#.S...C..................E...#',
      '#######WWWWWWWWWWWWWWW########',
    ],
  },
  {
    id: '5-4',
    world: 'warehouse',
    name: 'Rush Hour',
    type: 'escape',
    hint: 'The warehouse is flooding! Ride the belts and climb to the exit!',
    chaser: { kind: 'rise', fluid: 'water', delay: 4, speed: 22 },
    map: [
      '##################',
      '#........E.......#',
      '#....#######.....#',
      '#................#',
      '#................#',
      '#..<<<<.....>>>>.#',
      '#................#',
      '#.......U........#',
      '#.....-----......#',
      '#................#',
      '#....T...........#',
      '#.>>>>>>.........#',
      '#................#',
      '#................#',
      '#.........<<<<<<.#',
      '#................#',
      '#................#',
      '#..S.............#',
      '##################',
    ],
  },
  // --------------------------------------------------------------- THE CAVE
  {
    id: '6-1',
    world: 'cave',
    name: 'Dark Tunnels',
    type: 'normal',
    // Only the area around the slime and glowing crystals can be seen.
    dark: true,
    hint: "It's dark in here! Stalactites fall when you go under them. The bats are friendly.",
    map: [
      '################################',
      '#.V......V.......V.......V.....#',
      '#..............................#',
      '#....G.........B.........G..E..#',
      '#..........................#####',
      '######.....###########.....#####',
      '#....#.....#.........#.....#...#',
      '#....#..B..#....T....#.....#...#',
      '#..........V.........V.........#',
      '#..............................#',
      '#..S...........G...............#',
      '################################',
    ],
  },
  {
    id: '6-2',
    world: 'cave',
    name: 'Mine Shaft',
    type: 'normal',
    hint: 'Land on top of the mine cart to ride it over the lava. Watch out for the pickaxe!',
    // What's inside each metal box, in reading order.
    boxItems: [null, 'token', null],
    map: [
      '#IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII#',
      '#..................................#',
      '#..................................#',
      '#..................................#',
      '#.....................---------....#',
      '#.........................M........#',
      '#.........................M........#',
      '#.S...H==================.MK...E...#',
      '#######LLLLLLLLLLLLLLLLLL###########',
      '####################################',
    ],
  },
  {
    id: '6-3',
    world: 'cave',
    name: 'Deep Dark',
    type: 'collect',
    // Only the area around the slime and glowing crystals can be seen.
    dark: true,
    hint: 'Find all 3 power cores in the dark. Mining machines smash boxes open for you.',
    // What's inside each metal box, in reading order.
    boxItems: ['core', null],
    map: [
      '##############################',
      '#....V.......V.......V.......#',
      '#..P.........................#',
      '#####....G..........G...######',
      '#............................#',
      '#.....B...................M..#',
      '#.........................MK.#',
      '#........#######.........#####',
      '#..H====.#.....#.............#',
      '#..#######.....#...P.....G...#',
      '#..............#.......#.....#',
      '#..S...C.......#.......#.E...#',
      '##############################',
    ],
  },
  {
    id: '6-4',
    world: 'cave',
    name: 'Crystal Robot',
    type: 'boss',
    boss: 'crystal',
    hint: 'Trick the crystal robot into crashing into a mining machine, then eat an orb with your tongue!',
    map: [
      '#####################',
      '#...................#',
      '#...................#',
      '#...................#',
      '#..####.......####..#',
      '#...................#',
      '#...................#',
      '#...................#',
      '#K.S...........R...K#',
      '#####################',
    ],
  },
  // ---------------------------------------------------------------- THE ISLAND
  {
    id: '7-1',
    world: 'island',
    name: 'Beach Day',
    type: 'normal',
    hint: 'Waves wash over the sand! Hop from rock to rock, or climb the palm tree.',
    waves: { every: 9, from: 'left' },
    map: [
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '................................',
      '...........................T....',
      '.............................E..',
      '...............FFFFF........###.',
      '................Q.Y.........###.',
      '....T.............Y...###...###.',
      '..................Y...###...###.',
      '....S...T.........Y...###...###.',
      '...###..###.......Y.Z.###...###.',
      'WWW###zz###zzzzzzzYzzz###.$.###.',
      'WWW#############################',
    ],
  },
  {
    id: '7-2',
    world: 'island',
    name: 'Coconut Grove',
    type: 'normal',
    hint: 'Land on a hammock to bounce up high! Coconuts fall when you go under them.',
    map: [
      '........................................',
      '........................................',
      '........................................',
      '........................................',
      '........................$...............',
      '..................FFFFFFF...........T...',
      '..........T........Q.Q..................',
      '.........FFFFF.........Y............E...',
      '...FFFFF....Y..........Y...........####.',
      '....Q.Y.....Y..........Y.....FFFF..I###.',
      '......Y.....Y..........Y......Y....I###.',
      '......Y.....Y..........Y......Y....I###.',
      '......Y.....Y....T.....Y......Y....I###.',
      '.S....Y...J.Y...Z......Y.Z.J..Y....I###.',
      '########################################',
      '########################################',
    ],
  },
  {
    id: '7-3',
    world: 'island',
    name: 'Pearl Diving',
    type: 'collect',
    hint: 'Find all 3 pearls! Seagulls carry you off... or gobble you up. You can never tell which!',
    waves: { every: 8, from: 'right' },
    gulls: [
      { from: 3, to: 12, drop: [27, 7], nice: true },
      { from: 29, to: 38, drop: [40, 4], nice: false },
    ],
    blobSpots: [
      [17, 7],
      [22, 9],
      [27, 7],
      [35, 9],
      [10, 11],
    ],
    map: [
      '............................................',
      '............................................',
      '............................................',
      '............................................',
      '.....................$......................',
      '....................##......................',
      '........................................E...',
      '...........T......................T....###..',
      '................###~~~~~~~###..........###..',
      '................###...P...###..........###..',
      '.S..............###.......###~~~~~###..###..',
      '###.............###.......###.....###..###..',
      '###...##.P..##..###.......###...P.###..###..',
      '###zzz##zzzz##WW###WWWWWWW###WWWWW###WW###WW',
      '###zzz##zzzz##WW###WWWWWWW###WWWWW###WW###WW',
      '##############WW###WWWWWWW###WWWWW###WW###WW',
    ],
  },
  {
    id: '7-4',
    world: 'island',
    name: 'High Tide',
    type: 'escape',
    hint: 'The tide is coming in! Climb to the top before the water gets you!',
    chaser: { kind: 'rise', fluid: 'water', delay: 4, speed: 20 },
    map: [
      '....................',
      '....................',
      '....................',
      '....E...............',
      '...###..............',
      '...###.......$......',
      '...###~~~~~~~##.....',
      '...............T....',
      '...............FFFFF',
      '................Q.Y.',
      '..................Y.',
      '..................Y.',
      '..................Y.',
      '..................Y.',
      '.........T......Z.Y.',
      '..........#######.Y.',
      '....................',
      '....FFFFF...........',
      '....Q..Y............',
      '.......Y............',
      '.......Y............',
      '.......Y...T........',
      '.......Y............',
      '.S..J..Y............',
      '####################',
    ],
  },
  // ---------------------------------------------------------------- THE JUNGLE
  {
    id: '8-1',
    world: 'jungle',
    name: 'Into the Jungle',
    type: 'normal',
    hint: 'Quicksand! Get out fast. Watch out for leaves on the ground, and swing on the vine!',
    vines: [{ at: [27, 6], length: 5 }],
    map: [
      '............................................',
      '............................................',
      '............................................',
      '............................................',
      '..........................T.......T.........',
      '...................FFFFFFFFFF............E..',
      '......................Y.............########',
      '......................Y.............########',
      '......................Y.............########',
      '......................Y.............########',
      '.........T............Y.............########',
      '......................Y.............########',
      '..S.................C.Y.............########',
      '#######qqqqq#####%%%#####...........########',
      '#######qqqqq#####...#####WWWWWWWWWWW########',
      '#################xxx#####WWWWWWWWWWW########',
      '#########################WWWWWWWWWWW########',
    ],
  },
  {
    id: '8-2',
    world: 'jungle',
    name: 'Monkey Business',
    type: 'normal',
    hint: 'Bounce on the flowers! Big leaves tip over if you sit too long. Look out for bananas!',
    map: [
      '..........................................',
      '.....................................m..E.',
      '...............m...........m........######',
      '..............FFF.........FFF.......######',
      '..........................................',
      '..........................................',
      '..................T.......................',
      '......................T...................',
      '....######..__...__..##..__...............',
      '....######...........##..........T....*...',
      '..............................############',
      '........T.....................############',
      '..............................############',
      '..............................############',
      '..............................############',
      '..............................############',
      '..S....*......................############',
      '##########....................############',
      '##########xxxxxxxxxxxxxxxxxxxx############',
      '##########################################',
    ],
  },
  {
    id: '8-3',
    world: 'jungle',
    name: 'River Run',
    type: 'normal',
    hint: 'Piranhas! Ride the logs across the river. Snakes snap down: wait until they pull back up, then sneak past!',
    logs: [
      { row: 13, from: 8, to: 19 },
      { row: 13, from: 27, to: 37 },
    ],
    map: [
      '....................#######.............###...',
      '....................#######.............###...',
      '....................#######.............###...',
      '....................#######.............###...',
      '....................#######.............###...',
      '....................#######.............###...',
      '...................T#######.............###...',
      '....................#######.............###...',
      '....................#######.............###...',
      '.....T..............#######.............###...',
      '......................s.s...........T....s....',
      '..............................................',
      '..S....................T.C..................E.',
      '########WWWWWWWWWWWW#######WWWWWWWWWWW########',
      '########WWWWWWWWWWWW#######WWWWWWWWWWW########',
      '########WWWWWWWWWWWW#######WWWWWWWWWWW########',
      '########WWWWWWWWWWWW#######WWWWWWWWWWW########',
    ],
  },
  {
    id: '8-4',
    world: 'jungle',
    name: 'Golden Idols',
    type: 'collect',
    hint: 'Find all 4 golden idols! Grab the zipline handle to zoom across.',
    vines: [{ at: [44, 9], length: 5 }],
    ziplines: [{ from: [10, 5], to: [25, 10] }],
    map: [
      '...................................................###',
      '...................................................###',
      '........T.............P............................###',
      '....................#####__........................###',
      '......FFFFF.........#####..........................s..',
      '........Y.........................................T...',
      '........Y...........................................PE',
      '........Y.....................mP...................###',
      '........Y....................FFF.......FFFFFFF.....###',
      '........Y.....................Y..........Y.........###',
      '........Y.....................Y..........Y.........###',
      '........Y..............*...CT.Y..........Y.........###',
      '........Y.............##########.........Y.........###',
      '........Y.............##########........TY.........###',
      '........Y....T........##########....P....Y.........###',
      '........Y.............##########.........Y.........###',
      '..S.....Y.............##########.C.......Y.........###',
      '############%%%%%%%%%%############qqqqq###WWWWWWWWW###',
      '############..........############qqqqq###WWWWWWWWW###',
      '############xxxxxxxxxx####################WWWWWWWWW###',
    ],
  },
  // ---------------------------------------------------------------- THE FACTORY
  {
    id: '9-1',
    world: 'factory',
    name: 'Assembly Line',
    type: 'normal',
    hint: 'Watch out for the stamping presses and the saw blades! Time it right.',
    map: [
      '##################################',
      '######A####A####A####A############',
      '#................................#',
      '#..T.......................T.....#',
      '#S...............................#',
      '###>>>>>>>>>>>>>>>>>>>>>>>>>>....#',
      '#############################....#',
      '#.........o..............o.......#',
      '#................................#',
      '#.....T..........................#',
      '#.E....o....##.......o..##.......#',
      '##################################',
    ],
  },
  {
    id: '9-2',
    world: 'factory',
    name: 'Steam Works',
    type: 'normal',
    hint: 'Shoot a slime blob into the machine to move its platform, then climb in to get it back!',
    slimeMachines: [
      { at: [11, 8], shot: 'left', platform: { from: [13, 2], to: [10, 11], width: 4 } },
    ],
    laserTimings: [{ on: 1.5, off: 2.5 }],
    map: [
      '#####################d########',
      '#..........I.................#',
      '#..........I.nnnn............#',
      '#..T.......I.................#',
      '#.####.....I.................#',
      '#..........I.......T.........#',
      '#..........I.................#',
      '#..........I.................#',
      '#..........N.................#',
      '#............................#',
      '#............................#',
      '#S......................E....#',
      '###v####LLLLLLLL##############',
      '##############################',
    ],
  },
  {
    id: '9-3',
    world: 'factory',
    name: 'Meltdown',
    type: 'escape',
    hint: 'The lava is rising! Get the red key, open the laser gate and climb out!',
    chaser: { kind: 'rise', fluid: 'lava', delay: 6, speed: 13 },
    boxItems: ['token'],
    map: [
      '##################',
      '#................#',
      '#..E.............#',
      '#.####......T....#',
      '#................#',
      '#................#',
      '################a#',
      '#................#',
      '#..1.............#',
      '#IIII......#######',
      '#................#',
      '#................#',
      '#....#############',
      '#................#',
      '#........M.......#',
      '#######>>>>>.....#',
      '#................#',
      '#S...............#',
      '##################',
    ],
  },
  {
    id: '9-4',
    world: 'factory',
    name: 'The Big Machine',
    type: 'boss',
    boss: 'machine',
    hint: 'Shoot a slime blob into its mouth to run the belt backwards!',
    button: [22, 3],
    crushers: [10, 15],
    map: [
      '##########################',
      '#........................#',
      '#........................#',
      '#........................#',
      '#...................######',
      '#...................######',
      '#...................######',
      '#...................######',
      '#S..................R#####',
      '##...<<<<<<<<<<<<<<<<#####',
      '##...#####################',
      '##########################',
    ],
  },
  // ---------------------------------------------------------------- SKY CITY
  {
    id: '10-1',
    world: 'sky',
    name: 'Up in the Clouds',
    type: 'normal',
    hint: 'Fluffy clouds are soft: hop across before you sink! Ride the floating island, then slide down the rainbow!',
    // The island floats back and forth across the gap between the two ledges.
    islands: [{ from: [26, 9], to: [31, 9], width: 3 }],
    rainbows: [{ from: [39, 8], to: [50, 8] }],
    map: [
      '..........................................................',
      '..........................................................',
      '..........................................................',
      '..........................................................',
      '..........................................................',
      '..........................................................',
      '..............................T...........................',
      '..........................................................',
      '.............T.........T............C...............E.....',
      '.....................#####........#####.........#######...',
      '...............fff...#####........#####.........#######...',
      '..S......fff.......................................T......',
      '######....................................................',
      '######....................................................',
      '..........................................................',
      '..........................................................',
    ],
  },
  {
    id: '10-2',
    world: 'sky',
    name: 'Stormy Skies',
    type: 'normal',
    hint: 'Storm clouds rumble, then ZAP! Wait for the lightning to stop. Strong wind blows too!',
    // Much windier than the canyon: a strong gust every 6 seconds, blowing left.
    wind: { every: 6, gust: 3, strength: 150, dir: -1 },
    map: [
      '......................!...!....!..............',
      '...................................!..........',
      '................................T.............',
      '..............................................',
      '......!.................##....................',
      '...........!............##...#####............',
      '.......................T##...#####......E.....',
      '........................##...........######...',
      '........................##...........######...',
      '.........T..............##....................',
      '..................C.....##....................',
      '..S..............####...##....................',
      '#####...#####....####...##....................',
      '#####...#####...........##....................',
      '..............................................',
      '..............................................',
    ],
  },
  {
    id: '10-3',
    world: 'sky',
    name: 'Balloon Ride',
    type: 'normal',
    hint: 'Shoot the sleepy cloud to wake it up! Ride the balloon, then hold on to the kite: the wind will carry you.',
    // Long gusts with short calms, so a kite can carry you a long way.
    wind: { every: 4, gust: 3, strength: 120, dir: 1 },
    // The balloon waits past the sleepy cloud, then goes up, over and down to the ledge.
    balloons: [
      {
        path: [
          [17, 11],
          [17, 3],
          [30, 3],
          [30, 5],
        ],
      },
    ],
    map: [
      '............##....................................@@@.....',
      '............##....................................@@@.....',
      '............##...................k................@@@..E..',
      '............##....................................########',
      '............##....................................########',
      '............##....................................########',
      '............##................C...................########',
      '............##..............#####.................########',
      '.......T....##..............#####.................########',
      '............@@................T...................########',
      '............@@....................................########',
      '..S.........@@....................................########',
      '###################..............................T########',
      '###################...............................########',
      '............##....................................########',
      '............##....................................########',
    ],
  },
  {
    id: '10-4',
    world: 'sky',
    name: 'Sky Stars',
    type: 'collect',
    hint: 'Find all 5 stars! Use everything you have learned up here in the sky.',
    wind: { every: 4, gust: 3, strength: 120, dir: -1 },
    islands: [{ from: [32, 14], to: [39, 14], width: 3 }],
    balloons: [
      {
        path: [
          [30, 13],
          [30, 2],
          [43, 2],
          [43, 3],
        ],
      },
    ],
    // The kite blows you over to the tower; the rainbow takes you back down.
    rainbows: [{ from: [21, 2], to: [17, 12] }],
    map: [
      '........................................k.......',
      '................................................',
      '.........!.............P........................',
      '......................###....................P..',
      '...P..................###................######.',
      '.######...............###................######.',
      '.######...............###.......................',
      '..........T...........###...................!...',
      '....ff..............................T...........',
      '................................................',
      '........ff......................................',
      '................................................',
      '............ff..................................',
      '....................S.......E...............P.C.',
      '..#####.........################..........######',
      '..#...@.........################..........######',
      '..#.P.@.........................................',
      '..#...@....T....................................',
      '..############..................................',
      '.......#######..................................',
    ],
  },
  // ---------------------------------------------------------------- OUTER SPACE
  {
    id: '11-1',
    world: 'space',
    name: 'Lift Off',
    type: 'normal',
    hint: 'Step on the glowing pad to teleport! Ride the elevator up, then float across the zero gravity room.',
    teleporters: [{ a: [8, 14], b: [11, 14] }],
    elevators: [{ col: 12, from: 14, to: 5, speed: 90 }],
    zeroG: [{ from: [19, 1], to: [31, 8] }],
    map: [
      '###################IIIIIIIIIIIII########',
      '###########I.......................#####',
      '###########I.......................#####',
      '###########I.............T.........#####',
      '###########I....C........#..........E..#',
      '###########I..#####.............########',
      '###########I..I###I.............I#######',
      '###########I..I###I.............I#######',
      '###########I..I###I.............I#######',
      '###########I..I###I.............I#######',
      '###########.....................I#######',
      '#.........#.....................I#######',
      '#....T....#.....................I#######',
      '#.........#.....................I#######',
      '#.S.......#..............T......I#######',
      '########################################',
      '########################################',
    ],
  },
  {
    id: '11-2',
    world: 'space',
    name: 'Asteroid Belt',
    type: 'normal',
    hint: 'Bounce on the moon rock! Asteroids zoom along the tunnel: hide in the gaps when the edge blinks red.',
    asteroids: [{ row: 7, dir: 1, every: 6, speed: 280 }],
    boosters: ['up-right'],
    map: [
      '###################################.......######',
      '###################################............#',
      '###################################...........E#',
      '###################################.......######',
      '##############################............######',
      '#########.####T####.####.#####.T..........######',
      '####.####.####.####.####.#####............######',
      '..........................................######',
      '##...#########################C.+.........######',
      'I......I###########################.......######',
      'I......I###########################.......######',
      'I......I###########################.......######',
      'I....T.I###########################.......######',
      'I......I###########################.......######',
      'I......I###########################.......######',
      'I.S.D..I###########################.......######',
      '###################################.......######',
      '###################################.......######',
    ],
  },
  {
    id: '11-3',
    world: 'space',
    name: 'Upside Down',
    type: 'normal',
    hint: 'Touch a gravity switch and down becomes up! Stay away from black holes, and out from under the UFO when its beam flickers.',
    ufos: [{ row: 3, from: 33, to: 40, drop: [4, 12] }],
    map: [
      '#####################...####################',
      'I...............................g..........I',
      'I.....T...............T....................I',
      'I................0.........................I',
      'I.........................0................I',
      'I..........................................I',
      'I..........................................I',
      'I....................................T.....I',
      'I................................C.......E.I',
      'I..............................#############',
      'I..............................#############',
      'I..............................#############',
      'I..............................#############',
      'I..............................#############',
      'I..............................#############',
      'I.S........g...................#############',
      '#############..................#############',
      '#############..................#############',
    ],
  },
  {
    id: '11-4',
    world: 'space',
    name: 'Space Crystals',
    type: 'collect',
    hint: 'Find all 4 space crystals! Alien plants chomp: grab a moon rock with your tongue, then tap the tongue again to throw it at them.',
    zeroG: [{ from: [1, 1], to: [12, 10] }],
    // A teleporter on the high ledge by the door brings you back down: the
    // walls in that room are slippery, so there's no other way off the ledge.
    teleporters: [{ a: [38, 5], b: [42, 15] }],
    map: [
      '#IIIIIIIIIIII###############################',
      'I...................P#########I............I',
      'I............##.##############I............I',
      'I.....P...T..##.##############I............I',
      'I.....#......##.##############I............I',
      'I............##p##############I.....P......I',
      'I............##.##############I....###.....I',
      'I............##.##############I............I',
      'I............##.##############I............I',
      'I............##.##D###########I............I',
      'I............#................I.........T..I',
      '##############...........T....I............I',
      '##############................I............I',
      '#...##########................I............I',
      '#...##########................I............I',
      '#P...........p..S.....D.......p.....D....E.I',
      '############################################',
      '############################################',
    ],
  },
  // ---------------------------------------------------------------- CANDYLAND
  {
    id: '12-1',
    world: 'candy',
    name: 'Sweet Start',
    type: 'normal',
    hint: 'Bounce on the gumdrop to get over the chocolate river! Marshmallows squish when you sit on them.',
    map: [
      '....................................',
      '....................................',
      '....................................',
      '..............T.....................',
      '..........#########.................',
      '..........#########..............E..',
      '..........#########............#####',
      '...............................#####',
      '...............................#####',
      '#..............................#####',
      '#.....................T........#####',
      '#...T...............#####......#####',
      '#...................#####......#####',
      '#.S.......y.........#####.8..8.#####',
      '######888##hhhhhhhhh#####hhhhhh#####',
      '###########hhhhhhhhh#####hhhhhh#####',
    ],
  },
  {
    id: '12-2',
    world: 'candy',
    name: 'Caramel Caves',
    type: 'normal',
    hint: 'Sticky caramel holds you for a moment. Dodge the swinging candy canes, and slide down the licorice rope!',
    map: [
      '####################################',
      '####################################',
      '######tttttt####ttttt###############',
      '##.S.........|.........|....:..I####',
      '##.................T........:..I####',
      '##..........................:..I####',
      '######tttttt####ttttt####I..:..I####',
      '#########################I..:..I####',
      '#########################I..:..I####',
      '#########################I..:..I####',
      '#########################I..:..I####',
      '#########################I..:..I####',
      '#########################I..:..I####',
      '#########################I..:..I####',
      '#####tttttt##############I.....I####',
      '##................|............I####',
      '##.............................I####',
      '##.E.......................T...I####',
      '#####tttttt#########################',
      '####################################',
    ],
  },
  {
    id: '12-3',
    world: 'candy',
    name: 'Sour Storm',
    type: 'collect',
    hint: 'Find all 3 wrapped candies! Hop across the ice cream before it melts. Wait on the cake for the sour rain to stop!',
    map: [
      '........................................',
      '........................................',
      '................ww......ww..............',
      '........................................',
      '...P.j..................................',
      '..####..................................',
      '..####..................................',
      '..####..................................',
      '..####.......T..........................',
      '..####...............P..............P...',
      '..####............9................####.',
      '..####.............................####.',
      '..####........ii..##..ii..##............',
      '..####...9..T...............T...........',
      '..####.S.....................j........E.',
      '#############hhhhhhhhhhhhhhh############',
      '#############hhhhhhhhhhhhhhh############',
    ],
  },
  {
    id: '12-4',
    world: 'candy',
    name: 'King Claw',
    type: 'boss',
    boss: 'kingclaw',
    hint: "Make King Claw's hands miss, then eat them with your tongue! When his head falls, shoot slime into his mouth.",
    iceWalls: [
      { from: [0, 1], to: [0, 14] },
      { from: [21, 1], to: [21, 14] },
    ],
    map: [
      'IIIIIIIIIIIIIIIIIIIIII',
      '#....................#',
      '#....................#',
      '#....................#',
      '#..........R.........#',
      '#....................#',
      '#....................#',
      '#....................#',
      '#...###.........###..#',
      '#....................#',
      '#....................#',
      '#....................#',
      '#....................#',
      '#....................#',
      '#..S.y...........y...#',
      '######################',
    ],
  },
  // ------------------------------------------------------------ THE HAUNTED HOUSE
  {
    id: '13-1',
    world: 'haunted',
    name: 'Creaky Floors',
    type: 'normal',
    hint: 'Creaky floorboards fall away soon after you touch them, so hop across quick! Bounce on the bed to get upstairs.',
    map: [
      'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
      '#................................#',
      '#................................#',
      '#.....[.....[...........[........#',
      '#................................#',
      '#...................T............#',
      '#..E.............................#',
      '#################//////##--#######',
      '#IIIIIIIIIIIIIIIIIIIIIIII..IIIIII#',
      '#................................#',
      '#...[............[.......[.......#',
      '#................................#',
      '#....................T...........#',
      '#.S......................44......#',
      '######-##//////###################',
      '#####............#################',
      '#####............#################',
      '#####......T.....#################',
      '#####.4..........#################',
      '##################################',
    ],
  },
  {
    id: '13-2',
    world: 'haunted',
    name: 'Moving Day',
    type: 'normal',
    hint: "Haunted furniture! It shoves you if it bumps you, but stick to it while it's stopped and it gives you a ride. The dumbwaiter goes upstairs.",
    furniture: [
      { kind: 'wardrobe', at: [30, 12], to: [24, 12] },
      { kind: 'chair', at: [6, 6], to: [11, 6] },
      { kind: 'table', at: [13, 6], to: [20, 6] },
    ],
    dumbwaiters: [{ col: 4, from: 13, to: 6 }],
    map: [
      'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
      '#..................................#',
      '#..................................#',
      '#.......[..........[.........[.....#',
      '#.................T................#',
      '#..................................#',
      '#..............................E...#',
      '###I.I########I.......I#############',
      '#III.IIIIIIIIII.......IIIIIIIIIIIII#',
      '#..................................#',
      '#....[..........T.........[.T......#',
      '#..................................#',
      '#..................................#',
      '#................................S.#',
      '####################################',
      '####################################',
    ],
  },
  {
    id: '13-3',
    world: 'haunted',
    name: 'Web Site',
    type: 'normal',
    dark: true,
    hint: 'Grab a chandelier, drag to swing, and let go to fly! Spider webs hold you for a moment, but they make good stepping stones.',
    chandeliers: [
      { at: [10, 1], length: 4 },
      { at: [17, 1], length: 4 },
      { at: [24, 1], length: 4 },
    ],
    map: [
      'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
      '#&.................................#',
      '#.T................................#',
      '#..[.......T.......................#',
      '#................................E.#',
      '#.............&......&.......I######',
      '#.S..........................I######',
      '#######......................I######',
      '#######......................I######',
      '#######.....[.......[........I######',
      '#######......................I######',
      '#######......................I######',
      '#######......................I######',
      '#######......................I######',
      '#######......................I######',
      '#######..........T...........I######',
      '####################################',
      '####################################',
    ],
  },
  {
    id: '13-4',
    world: 'haunted',
    name: 'Pumpkin Patch',
    type: 'collect',
    hint: 'Find all 4 glowing pumpkins! Touch a bookcase to spin through a secret passage.',
    bookcases: [
      { a: [20, 18], b: [23, 18] },
      { a: [4, 18], b: [17, 8] },
      { a: [42, 12], b: [23, 8] },
    ],
    chandeliers: [{ at: [11, 11], length: 2 }],
    dumbwaiters: [{ col: 25, from: 18, to: 8 }],
    furniture: [{ kind: 'table', at: [27, 8], to: [33, 8] }],
    map: [
      'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
      '#.....................#....................#',
      '#..[.......[......[...#...[......[......[..#',
      '#.....................#....................#',
      '#......T..............#........T...........#',
      '#.....................#....................#',
      '#.....................#....................#',
      '#.....................#....................#',
      '#.P...................#.................P..#',
      '####//////##############I.III......I########',
      '#III......IIIIIIIIIIII#II.III......IIIIIIII#',
      '#.............P.......#....................#',
      '#.............##......#.................P..#',
      '#.....................#..............--I####',
      '#..[........[.........#....[...........IIII#',
      '#......&..............#...................I#',
      '#...............T.....#.......T...........I#',
      '#.....................#...................I#',
      '#.S.......E...........#..............44...I#',
      '############################################',
    ],
  },
  // ------------------------------------------------------- INSIDE THE COMPUTER
  {
    id: '14-1',
    world: 'computer',
    name: 'Boot Up',
    type: 'normal',
    hint: 'Data streams carry you along! Hop across the pop-up windows while they are open.',
    popups: [
      { at: [15, 13], width: 3 },
      { at: [24, 11], width: 3, offset: 2 },
    ],
    map: [
      '#############IIIIIIIIIIIIIIII###############',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#..........................................#',
      '#....................................T....E#',
      '#.................................}}}}}}}}}#',
      '#.....T....................................#',
      '#...#####..................................#',
      '#.............................C............#',
      '#...................T........###############',
      '#.........T.........##.......###############',
      '#.S.........#.......##.......###############',
      '#}}}}}}}}}}}}.......##.......###############',
      '#############.......##.......###############',
    ],
  },
  {
    id: '14-2',
    world: 'computer',
    name: 'Bug Hunt',
    type: 'normal',
    hint: 'Viruses chase you: shoot them with a slime blob to delete them! Glitchy blocks blink on and off, and cables zoom you somewhere new.',
    cables: [
      {
        a: [43, 11],
        b: [30, 7],
        path: [
          [43, 9],
          [30, 9],
        ],
      },
    ],
    map: [
      '###############IIIIIIIIIIII###################',
      '#..........................#.................#',
      '#..........................#.................#',
      '#..........................#.................#',
      '#..........................#........T........#',
      '#..........................#........##.......#',
      '#..........................#........##e......#',
      '#..........................#........##.....E.#',
      '#..........................###################',
      '#..........................###################',
      '#......T...................#.................#',
      '#...#######..................C...T..e........#',
      '#....................T...?..##################',
      '#....................##.....##################',
      '#....................##.....##################',
      '#...........T.....?..##.....##################',
      '#.S......e...........##.....##################',
      '###############......##.....##################',
    ],
  },
  {
    id: '14-3',
    world: 'computer',
    name: 'Copy That',
    type: 'normal',
    hint: 'Step on the copy pad to paste a copy of you past the laser. Eat the old you with your tongue to grow DOUBLE size!',
    // The security laser is always on: the copy pad is the only way past it.
    laserTimings: [{ on: 1, off: 0 }],
    copyPads: [{ copy: [12, 15], paste: [17, 15] }],
    cursors: [{ from: [19, 10], to: [24, 10], drop: [37, 10] }],
    map: [
      '##############d#######IIIIIIIIIIII############',
      '#............................................#',
      '#..........................................E.#',
      '#........................................#####',
      '#.......................................#....#',
      '#.......................................#....#',
      '#......................................;#....#',
      '#....................................T.;#....#',
      '#......................................;#....#',
      '#...T..................................;#....#',
      '#..####.................................#....#',
      '#..................................C....#....#',
      '#..................T..............############',
      '#.........T.......................############',
      '#.................................############',
      '#.S..;;;;.........;;;.............############',
      '######################............############',
    ],
  },
  {
    id: '14-4',
    world: 'computer',
    name: 'Firewall',
    type: 'escape',
    hint: 'The firewall is coming! Use everything you have learned to get to the door before it burns you.',
    chaser: { kind: 'wall', dir: 1, delay: 5, speed: 34 },
    laserTimings: [{ on: 1, off: 0 }],
    popups: [{ at: [14, 15], width: 3, open: 5, closed: 2 }],
    cables: [
      {
        a: [39, 6],
        b: [43, 6],
        path: [
          [39, 2],
          [43, 2],
        ],
      },
    ],
    cursors: [{ from: [44, 4], to: [47, 4], drop: [57, 6] }],
    copyPads: [{ copy: [57, 7], paste: [62, 7] }],
    map: [
      '############IIIIIIIIIIIIIIIIIIII#########I######IIIIIII#####d#####',
      '#........................................I.......................#',
      '#........................................I.......................#',
      '#........................................I...T...................#',
      '#........................................I.......................#',
      '#........................................I.......................#',
      '#.................................C..e...I.....#.................#',
      '#...............................#########I}}}}}}................E#',
      '#............................?..I########I######.......###########',
      '#.........................T.....I########I######.......###########',
      '#........................---....I########I######.......###########',
      '#...............................I########I######.......###########',
      '#...............................I########I######.......###########',
      '#......T.....................?..I########I######.......###########',
      '#.....................e..;;.....I########I######.......###########',
      '#...................############I########I######.......###########',
      '#.S........#........############I########I######.......###########',
      '#}}}}}}}}}}}........############I########I######.......###########',
    ],
  },
  // ------------------------------------------------------- THE ROBOT FACTORY
  {
    id: '15-1',
    world: 'robots',
    name: 'Some Assembly Required',
    type: 'normal',
    hint: 'Robot arms grab you and toss you away, so sneak past while they rest! Touch a spring pad to go BOING.',
    // The spring pad by the lava pit flies you over it; the one in the shaft goes straight up.
    springs: ['up-left', 'up'],
    // The arm upstairs tosses you up (you land back on the belt); the one downstairs, back left.
    arms: [{ toss: 'up' }, { toss: 'left' }],
    map: [
      'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
      '#....................................I',
      '#....................................I',
      '#..........T.........................I',
      '#....................................I',
      '#................................####I',
      '#.E.....(.................,..........I',
      '#<<<<<<<<<<<<LLLLLLLLLLLL########I...I',
      '#################################I...I',
      '#################################I...I',
      '#IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII...I',
      '#....................................I',
      '#..............T.....................I',
      '#.S...................(...........,..I',
      '#>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>>####I',
      '######################################',
    ],
  },
  {
    id: '15-2',
    world: 'robots',
    name: 'Spark Plug',
    type: 'normal',
    hint: 'Welding torches glow, then shower sparks: wait for them! Ride the lift up, then whoosh through the tube.',
    // The only way up the slippery shaft...
    lifts: [{ col: 18, from: 14, to: 5 }],
    // ...and the only way into the room with the door.
    tubes: [
      {
        a: [2, 4],
        b: [24, 14],
        path: [
          [2, 2],
          [21, 2],
          [21, 13],
          [24, 13],
        ],
      },
    ],
    map: [
      'IIIIII"IIIIII"IIIIIIII"IIIIIIIIIIIIIII"III',
      '#...................I#...................#',
      '#...................I#...................#',
      '#.......T...........I#............T......#',
      '#...................I#..................E#',
      '#################I..I#................####',
      '#################I..I#...................#',
      '#################I..I#.........####......#',
      '#################I..I#...................#',
      '#################I..I#...................#',
      '#######"####"####I..I#...####............#',
      '#................I..I#...................#',
      '#................I..I#...........T.......#',
      '#..........T........I#...................#',
      '#.S.................I#...................#',
      '##########################################',
    ],
  },
  {
    id: '15-3',
    world: 'robots',
    name: 'Security Breach',
    type: 'normal',
    hint: "If a patrol robot's searchlight spots you, the alarm doors slam shut for a while. Sniper robots shoot where you were, so keep moving! Ride the robot helper across the slippery floor.",
    // The only way across the slippery floor.
    helpers: [{ at: [17, 14], to: 30 }],
    map: [
      '############################################',
      '#.....#...............................T....#',
      '#.....#....................................#',
      '#..T..#....................................#',
      '#.....#..................T.................#',
      '#.....#......6.............................#',
      '#.....#......#.............................#',
      '#.....]....................................#',
      '#.....]....................................#',
      '#.E...]...............5....................#',
      '###############################............#',
      '#################IIIIIIIIIIIIII............#',
      '#...............]...................T......#',
      '#..........T....]..........................#',
      '#.S.....5.......]..........................#',
      '#################IIIIIIIIIIIIII#############',
      '############################################',
    ],
  },
  {
    id: '15-4',
    world: 'robots',
    name: 'Boxing Match',
    type: 'boss',
    boss: 'boxer',
    hint: "Collect the power cores, then lick the giant box... Trick Boxer Bot into punching a metal box, then lick him while he's dizzy!",
    springs: ['up'],
    // Boxer Bot walks around the arena under the lava ceiling. Beat him for the last power core.
    arena: { from: [19, 7], to: [44, 15] },
    map: [
      '##############################################',
      '#................#############################',
      '#.P..............#############################',
      '#####.........T..#############################',
      '#IIII............#############################',
      '#............P...#############################',
      '#.......#######..##LLLLLLLLLLLLLLLLLLLLLLLLLL#',
      '#................##...#....#.....#.....#...#.#',
      '#....T...........##..........................#',
      '#.........P......##..........................#',
      '#IIIIIIIIIII.....##..........................#',
      'I................##..----..............----..#',
      'I............................................#',
      'I............................................#',
      'I.S..........,.C.......M.......R.......M....E#',
      '#>>>>>>>>>>>>######....M...............M.....#',
      '##############################################',
    ],
  },
  // ------------------------------------------------------------- THE TOY BOX
  {
    id: '16-1',
    world: 'toys',
    name: "Child's Play",
    type: 'normal',
    hint: 'Wind-up toys hurt, so hop over them! Spinning tops just bump you. Touch the jack-in-the-box: POP!',
    // The jack-in-the-box is the only way out of the shiny plastic toy box you start in.
    jacks: ['up'],
    map: [
      '########################################',
      '#......................................#',
      '#.....T................................#',
      '#......................................#',
      '#......................................#',
      '#............##........................#',
      'IIIIIIIIIIII....II######...............#',
      'I................I######...............#',
      'I................I######.........T.....#',
      'I......T.........I######...............#',
      'I..--..---.......I######..----...XX....#',
      'I................I######...............#',
      'I.S..)....`..7...I######^^...)...`..E..#',
      '########################################',
    ],
  },
  {
    id: '16-2',
    world: 'toys',
    name: 'Block Party',
    type: 'normal',
    hint: 'Bump a tower of blocks and it topples over the way it leans. Stay out of the way, then climb the blocks! Bouncy balls just knock you away.',
    // The tower at the bottom of the slippery plastic slide falls onto it, one block on each step.
    towers: [
      { at: [17, 13], height: 7, fall: 'right' },
      { at: [37, 13], height: 4, fall: 'left' },
    ],
    balls: [
      { at: [9, 6], height: 4 },
      { at: [34, 5], height: 5, dir: -1 },
    ],
    map: [
      '##########IIIIIIIIIIIIIIIII#################',
      '#..........................................#',
      '#....T.....................................#',
      '#..........................................#',
      '#.......................................T..#',
      '#.........................T................#',
      '#..........................................#',
      '#..........................................#',
      '#.....T................I######.............#',
      '#.....................II######.............#',
      '#..----..............III######.............#',
      '#...................IIII######.............#',
      '#..................IIIII######.............#',
      '#.S...............IIIIII######.^^........E.#',
      '############################################',
    ],
  },
  {
    id: '16-3',
    world: 'toys',
    name: 'Off the Rails',
    type: 'normal',
    hint: "All aboard! Ride on the toy train's roof across the shiny plastic floor, but don't get run over!",
    // The only way across the slippery plastic floor...
    trains: [{ at: [11, 13], to: 32 }],
    // ...and the only way up to the door.
    jacks: ['up'],
    towers: [{ at: [38, 13], height: 4, fall: 'right' }],
    // (It bounces too low to get over the bumper and into the train's way.)
    balls: [{ at: [5, 8], height: 1.5 }],
    map: [
      '##########IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
      '#..............................................I',
      '#..............................................I',
      '#...T..........................................I',
      '#..............................................I',
      '#............................................E.I',
      '#..........................................####I',
      '#..............................................I',
      '#..............................................I',
      '#....................................T.........I',
      '#............T.................................I',
      '#..............................................I',
      '#.........#....................................I',
      '#.S...`...#........................#........7).I',
      '###########IIIIIIIIIIIIIIIIIIIIIIII#############',
    ],
  },
  {
    id: '16-4',
    world: 'toys',
    name: 'Grin and Bear It',
    type: 'escape',
    hint: "Uh oh, playtime! A giant hand is walking a GIANT teddy bear after you. Don't let it squish you: run for the door!",
    chaser: { kind: 'bear', delay: 6, speed: 28 },
    // The tower falls onto the plastic slide, one block on each step...
    towers: [{ at: [13, 12], height: 5, fall: 'right' }],
    // ...and the jack-in-the-box gets you over the tall plastic wall.
    jacks: ['up'],
    balls: [
      { at: [31, 3], height: 4 },
      { at: [58, 4], height: 4, dir: -1 },
    ],
    map: [
      '########IIIIIIIIIIIIIIIII#############IIIIIIIIIIIII#############',
      '#..............................................................#',
      '#..............................................................#',
      '#..............................................................#',
      '#..T..........................T................................#',
      '#.........................................##I.##...............#',
      '#............................---............I..................#',
      '#...........................................I...........T......#',
      '#....................C......................I..................#',
      '#...---..........I#####..---................I....---...---.....#',
      '#...............II#####.....................I..................#',
      '#..............III#####.....................I..................#',
      '#.S.....).....IIII#####....`......`........7I.......).........E#',
      '################################################################',
    ],
  },
  // -------------------------------------------------------------- THE FOREST
  {
    id: '17-1',
    world: 'forest',
    name: 'Knock on Wood',
    type: 'normal',
    hint: 'Smooth tree trunks are too slippery to stick to... but listen for the woodpecker! Bounce on the big mushrooms!',
    // Each woodpecker pecks its holes in order, from the bottom up.
    woodpeckers: [
      {
        holes: [
          [12, 13],
          [12, 10],
          [12, 6],
        ],
      },
      {
        holes: [
          [36, 9],
          [36, 5],
        ],
      },
    ],
    mushrooms: [{ at: [4, 14] }, { at: [20, 14] }],
    map: [
      '............................................',
      '............................................',
      '.........................................E..',
      '......................................#####.',
      '............T...............................',
      '....................................I.......',
      '............I.......................I.......',
      '.......T....I.......................I.......',
      '...--------.I......#########........I.......',
      '............I.......................I.......',
      '............I.......................I.......',
      '............I.................##############',
      '............I..............T..##############',
      '............I.................##############',
      '............I.................##############',
      '..S.........I.................##############',
      '########################WWWWWW##############',
      '############################################',
    ],
  },
  {
    id: '17-2',
    world: 'forest',
    name: 'Leaf It to Me',
    type: 'normal',
    hint: 'Fallen birch logs are slippery, but you can sink into leaf piles. Soggy, sparkly piles hide water! And watch out for squirrels!',
    // The safe piles are the only way across the slippery logs; the soggy
    // ones down in the dips hide puddles.
    leafPiles: [
      { at: [13, 12] },
      { at: [19, 12] },
      { at: [25, 12] },
      { at: [31, 12] },
      { at: [11, 13] },
      { at: [16, 13] },
      { at: [22, 13] },
      { at: [28, 13] },
      { at: [34, 13] },
    ],
    squirrels: [
      { at: [15, 4], to: 19 },
      { at: [27, 4], to: 31 },
    ],
    map: [
      '..................................................',
      '..................................................',
      '..................................................',
      '..................................................',
      '..................................................',
      '..............-------.....-------.................',
      '..................................................',
      '..................................................',
      '..................................................',
      '......T...........................................',
      '.........................T........................',
      '..................................................',
      '..S.......................T............C.......E..',
      '##########IWWIIIWWIIIIWWIIIIWWIIIIWWI#############',
      '##################################################',
    ],
  },
  {
    id: '17-3',
    world: 'forest',
    name: 'Mind Your Beeswax',
    type: 'normal',
    hint: "Don't get too close to the beehives! If the bees chase you, get far away or hide inside a hollow log. And look out for rolling logs!",
    // One hollow log is the bridge over the stream (crawl through to sneak
    // under the bees), and the other is the only way under the giant tree.
    hollowLogs: [
      { at: [12, 11], length: 12 },
      { at: [30, 11], length: 8 },
    ],
    hives: [{ at: [9, 9] }, { at: [17, 6] }, { at: [41, 9] }],
    rollingLogs: [{ at: [24, 12], to: 28, speed: 80 }],
    map: [
      '..............................IIIIIIII..............',
      '..............................IIIIIIII..............',
      '..............................IIIIIIII..............',
      '..............................IIIIIIII..............',
      '..............................IIIIIIII..............',
      '................----..........IIIIIIII..............',
      '..............................IIIIIIII..............',
      '..............................IIIIIIII..............',
      '.......-----..................IIIIIIII.-----........',
      '..............................IIIIIIII..............',
      '.....T..............................................',
      '..................T...............T.................',
      '..S..............................................E..',
      '##############WWWWWWWW########IIIIIIII##############',
      '####################################################',
    ],
  },
  {
    id: '17-4',
    world: 'forest',
    name: 'Out of the Woods',
    type: 'collect',
    hint: 'Collect all the honey jars to open the door... but the bees are guarding them! Use everything you know to get out of the woods.',
    leafPiles: [
      { at: [13, 15] },
      { at: [18, 15] },
      { at: [10, 16] },
      { at: [15, 16] },
      { at: [21, 16] },
    ],
    squirrels: [{ at: [14, 8], to: 18 }],
    // The tall tree blocks the way: climb the woodpecker's holes.
    woodpeckers: [
      {
        holes: [
          [29, 13],
          [29, 10],
          [29, 6],
        ],
      },
    ],
    mushrooms: [{ at: [40, 14] }],
    // A bridge over the stream, and a tunnel under the giant tree.
    hollowLogs: [
      { at: [48, 8], length: 10 },
      { at: [63, 8], length: 6 },
    ],
    rollingLogs: [{ at: [58, 9], to: 62 }],
    // Every honey jar has bees guarding it.
    hives: [{ at: [31, 6] }, { at: [42, 3] }, { at: [52, 4] }, { at: [71, 6] }],
    map: [
      '...............................................................IIIIII.........',
      '...............................................................IIIIII.........',
      '.........................................----..................IIIIII.........',
      '...................................................----........IIIIII.........',
      '.............................T..P..............................IIIIII.........',
      '..............................----.............................IIIIII.----....',
      '.............................I..............P..................IIIIII.........',
      '.............................I.........#######................................',
      '.............................I.......................P............T...........',
      '.............-------.........I..........................................P..E..',
      '.............................I.................I##WWWWWW#######IIIIII#########',
      '.............................I.................I##WWWWWW######################',
      '.............................I.................I##############################',
      '.............................I.................I##############################',
      '.............................I.................I##############################',
      '..S..........T...............I......C..........I##############################',
      '#########IWWIIIWWIIIIWWI######################################################',
      '##############################################################################',
    ],
  },
  // ------------------------------------------------------------- THE KITCHEN
  {
    id: '18-1',
    world: 'kitchen',
    name: "Now We're Cooking",
    type: 'normal',
    hint: 'Stove burners glow orange, then get HOT: wait for them to cool down! Touch the toaster: POP!',
    // Two burners on the stove, under the range hood: the only way across.
    burners: [{ at: [13, 9] }, { at: [17, 9] }],
    // The toaster pops you up under the cabinet, and its toast is the bridge to the door.
    toasters: [{ at: [25, 10], toast: [30, 6] }],
    map: [
      'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
      '#...........IIIIIIIII...####...............#',
      '#...........IIIIIIIII...####...T...........#',
      '#...........IIIIIIIII...####...............#',
      '#...........IIIIIIIII......................#',
      '#....T......IIIIIIIII....................E.#',
      '#...........IIIIIIIII............I##########',
      '#...........IIIIIIIII............I##########',
      '#..-----........T................I##########',
      '#................................I##########',
      '#...........#########..C.........I##########',
      '#...........#########..######....I##########',
      '#...........#########..######....I##########',
      '#.S......)..#########..######....I##########',
      '############################################',
    ],
  },
  {
    id: '18-2',
    world: 'kitchen',
    name: 'Blender Bender',
    type: 'normal',
    hint: "Rolling pins flatten you, so wait for one to stop! Whirling blenders and mixers suck you in: don't get too close.",
    // Each rolling pin rolls along a whole counter you have to cross.
    rollingPins: [
      { at: [17, 8], to: 6 },
      { at: [41, 6], to: 37 },
    ],
    // Cross the blender and the mixer while they're resting.
    blenders: [{ at: [25, 9] }, { at: [30, 9], kind: 'mixer' }],
    map: [
      'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
      '#............................................#',
      '#............................................#',
      '#............................................#',
      '#...........T................................#',
      '#...........................T................#',
      '#.........----.............................E.#',
      '#....................................#########',
      '#....................................#########',
      '#.....############.....C.............#########',
      '#.....############....############...#########',
      '#.....############....############...#########',
      '#.....############....############...#########',
      '#.S...############....############.T.#########',
      '##############################################',
    ],
  },
  {
    id: '18-3',
    world: 'kitchen',
    name: 'Chill Out',
    type: 'normal',
    hint: 'Climb up inside the fridge (the shelves are icy!) before its door swings shut. Cross the sink when the faucet is off!',
    // The only way up is inside the fridge; its door swings shut now and then.
    fridges: [{ from: [1, 3], to: [6, 14], door: 'right' }],
    // The faucet fills the sink you have to cross.
    faucets: [{ at: [28, 3] }],
    map: [
      'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
      '#IIIIIII..................#####..............#',
      '########.......T..........#####..............#',
      '#............................................#',
      '#............................................#',
      '#.......#############........................#',
      '#.................................T..........#',
      '#.IIII.......................................#',
      '#.......................C...............E....#',
      '#.....................I####...################',
      '#...T.................I####WWW################',
      '#..IIII...............I#######################',
      '#.....................I#######################',
      '#.....................I#######################',
      '#.........S...........I#######################',
      '##############################################',
    ],
  },
  {
    id: '18-4',
    world: 'kitchen',
    name: 'Sunny Side Up',
    type: 'boss',
    hint: 'Collect the golden eggs, then fight the Fried Bombird! Dodge its exploding eggs, climb the shelves and jump into its frying pan!',
    boss: 'bombird',
    // The Fried Bombird flies along the top of the arena (at R). Each hit drops
    // you back on the floor at `drop`; beat it for the last golden egg.
    arena: { from: [20, 1], to: [44, 14], drop: [32, 14] },
    rollingPins: [{ at: [17, 8], to: 12 }],
    map: [
      'IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
      '#..................I.........................I',
      '#..................I.........................I',
      '#....P.............I.........................I',
      '#..-----........T..I............R............I',
      '#..................I.........................I',
      '#.........P........I.........................I',
      '#.......------.....I.........................I',
      '#..................I.....---......---....---.I',
      '#...........######.I.........................I',
      '#...........######.I.........................I',
      '#...-----...######...........................#',
      '#...........######....----....----....----...#',
      '#.........P.######...........................#',
      '#.S.........######...C....................E..#',
      '##############################################',
    ],
  },
  // ------------------------------------------------------------- THE PYRAMID
  {
    id: '19-1',
    world: 'pyramid',
    name: 'Mummy Dearest',
    type: 'normal',
    hint: "Mummies grab you and THROW you (it doesn't hurt). Sneak past along the ceiling, or while one is dizzy! Get out of quicksand fast.",
    mummies: [
      { at: [7, 13], to: 15 },
      { at: [42, 6], to: 33 },
    ],
    scarabs: [
      { at: [3, 13], to: 6 },
      { at: [9, 9], to: 11 },
      { at: [26, 13], to: 30 },
      { at: [40, 6], to: 43 },
    ],
    map: [
      '##############################################',
      '##############################################',
      '##############################################',
      '##############################################',
      '##################IIIIIIIIIIIII###############',
      '##################....................T......#',
      '######....########..........................E#',
      '######.........................###############',
      '######.......................T.###############',
      '######.$....^^.................###############',
      '##################.............###############',
      '##################.............###############',
      '#...........T..................###############',
      '#.S........................C...###############',
      '#####################qqqqq####################',
    ],
  },
  {
    id: '19-2',
    world: 'pyramid',
    name: 'Rock and Roll',
    type: 'normal',
    hint: 'Boulders roll down the stairs: listen for the rumble, and climb between them! Pull levers and press buttons to open secret doors.',
    // Boulders roll down the stairs and fall into the fire pit at the bottom.
    rollingBoulders: [
      {
        path: [
          [46, 9],
          [38, 9],
          [38, 10],
          [34, 10],
          [34, 11],
          [30, 11],
          [30, 12],
          [26, 12],
          [26, 13],
          [22, 13],
          [22, 14],
          [21, 14],
        ],
      },
    ],
    // The lever up in the little room opens the way to the stairs; the button
    // at the top of the stairs opens the way to the door.
    secretDoors: [
      { from: [7, 11], to: [7, 14], lever: [6, 4] },
      { from: [37, 2], to: [37, 3], button: [42, 9] },
    ],
    scarabs: [{ at: [9, 14], to: 18 }],
    map: [
      '################################################',
      '################################################',
      '#########................T...........#.........#',
      '#......##.E..........................#.........#',
      '#.T....############IIIIIIIIIIIIIIIIIIIIIIII..###',
      '#......############I...........................#',
      '###..##############I...........................#',
      '###..##############I............T..............#',
      '###..##############I...........................#',
      '###..##############I...........................#',
      '###..##############I...................#########',
      '#......#...........................#############',
      '#......#.......................#################',
      '#......#...................#####################',
      '#.S....#....C..........#########################',
      '#####################L##########################',
    ],
  },
  {
    id: '19-3',
    world: 'pyramid',
    name: 'Sands of Time',
    type: 'normal',
    hint: 'Sand pours from the ceiling (it trickles first): wait for it to stop! Holes in the walls shoot darts when they click and glow red. Keep moving!',
    // The sandfalls take turns blocking the long corridor.
    sandfalls: [
      { at: [10, 14] },
      { at: [17, 14] },
      { at: [24, 14] },
      { at: [38, 2], offset: 0.5 },
      { at: [9, 5] },
    ],
    // Dart traps shoot across the shaft, and down from the ceiling at the top.
    darts: [
      { at: [30, 12], dir: 'right' },
      { at: [34, 9], dir: 'left' },
      { at: [30, 5], dir: 'right' },
      { at: [42, 1], dir: 'down' },
    ],
    scarabs: [
      { at: [3, 16], to: 8 },
      { at: [16, 10], to: 27 },
    ],
    map: [
      '##############################################',
      '##############################################',
      '###############################..........T...#',
      '##########....................#.............E#',
      '##########....................#...############',
      '####..........................#...############',
      '####..........................#...############',
      '####..............................############',
      '####..............................############',
      '####..T.......................#...############',
      '####........^^^...............#...############',
      '###############################...############',
      '###############################...############',
      '###############################...############',
      '#.................................############',
      '#.............T...................############',
      '#.S..^^.........................C.############',
      '####################WW########################',
    ],
  },
  {
    id: '19-4',
    world: 'pyramid',
    name: 'Bringing Down the House',
    type: 'escape',
    hint: 'The pyramid is falling down! Get DOWN to the door at the bottom, fast, before the ceiling comes down on you!',
    chaser: { kind: 'collapse', delay: 4, speed: 16 },
    // A sliding stone block carries you over the torch fire.
    stoneBlocks: [{ from: [22, 9], to: [18, 9] }],
    mummies: [{ at: [21, 20], to: 26 }],
    sandfalls: [{ at: [23, 11] }],
    // The button opens the way to the hole in the floor.
    secretDoors: [{ from: [25, 11], to: [25, 13], button: [13, 13] }],
    rollingBoulders: [
      {
        path: [
          [36, 17],
          [16, 17],
          [16, 20],
        ],
      },
    ],
    scarabs: [
      { at: [17, 5], to: 23 },
      { at: [12, 20], to: 15 },
      { at: [30, 20], to: 38 },
    ],
    map: [
      '..................#######..................',
      '.................####.####.................',
      '................####.T.####................',
      '...............####.....####...............',
      '..............####...S...####..............',
      '.............####.........####.............',
      '............############..#####............',
      '...........####.............####...........',
      '..........####...............####..........',
      '.........####.................####.........',
      '........########..#LLLL############........',
      '.......####..............#......####.......',
      '......####...............#.......####......',
      '.....####..T.............#.....C..####.....',
      '....#######################..##########....',
      '...####.............................####...',
      '..####...............................####..',
      '.####.................................####.',
      '###############..##########################',
      '###................................T....###',
      '##..........................E....^^......##',
      '######WW##LL###############################',
    ],
  },
  // ------------------------------------------------------- DINOSAUR VALLEY
  {
    id: '20-1',
    world: 'dino',
    name: 'Tar-rific!',
    type: 'normal',
    hint: "Sticky tar holds you still for a moment (it doesn't hurt). Geysers bubble, then WHOOSH: wait by one and it blasts you up!",
    // Three tar pits too wide to stretch over: you have to go through the tar.
    tarPits: [
      { at: [9, 13], width: 8 },
      { at: [25, 6], width: 6 },
      { at: [34, 13], width: 6 },
    ],
    // The geysers blast you up under the overhangs of the slippery obsidian cliffs.
    geysers: [{ at: [19, 12] }, { at: [41, 12] }],
    map: [
      '..................................................',
      '..................................................',
      '..................................................',
      '............................................T.....',
      '..................................................',
      '......................C........................E..',
      '..................#######......###......##########',
      '....................IIIIIIII######........IIIIIIII',
      '....................IIIIIIII######........IIIIIIII',
      '....................IIIIIIII######........IIIIIIII',
      '....................IIIIIIII######........IIIIIIII',
      '............T.......IIIIIIII######...T....IIIIIIII',
      '..S.................IIIIIIII######........IIIIIIII',
      '#########........#################......##########',
      '##################################################',
    ],
  },
  {
    id: '20-2',
    world: 'dino',
    name: 'Stomping Grounds',
    type: 'normal',
    hint: 'Big dinosaurs stomp back and forth: their feet hurt! Climb up out of the way and let them walk by underneath you.',
    // Each dinosaur stomps across the whole way through; climb onto the log or
    // the rock in the middle and let it walk by underneath.
    stompers: [
      { at: [9, 12], to: 17 },
      { at: [25, 9], to: 33 },
      { at: [55, 12], to: 47 },
    ],
    map: [
      '............................................................',
      '............................................................',
      '............................................................',
      '....................T.......................................',
      '....................##......................................',
      '....................##......................................',
      '....................##########..............................',
      '....................##...................T..................',
      '....................##......................................',
      '............---.....##..............C...X..X......---.......',
      '....................##################......................',
      '....................##################......................',
      '..S.................##################....................E.',
      '######################################LLLLLLL###############',
      '############################################################',
    ],
  },
  {
    id: '20-3',
    world: 'dino',
    name: 'Neck and Neck',
    type: 'normal',
    hint: 'Long-neck dinosaurs are friendly: ride on their backs across the lake! Sit on a giant fern leaf and it flings you. BOING!',
    // Two long-necks wade across the lake, one after the other.
    longNecks: [
      { at: [12, 11], to: 19 },
      { at: [31, 11], to: 24 },
    ],
    // One fern flings you up the obsidian cliff, the other over the lava.
    ferns: [{ at: [38, 11] }, { at: [45, 4], dir: 'up-right' }],
    // A swinging vine (like the jungle's) hangs from the cliff's overhang.
    vines: [{ at: [38, 7], length: 3 }],
    map: [
      '..............................................................',
      '..............................................................',
      '..............................................................',
      '..............................................................',
      '..............................................................',
      '..........................................................T...',
      '......................................##########..............',
      '........................................IIIIIIII..............',
      '........................................IIIIIIII............E.',
      '........................................IIIIIIII......########',
      '........................................IIIIIIII......########',
      '......................T.................IIIIIIII......########',
      '......................##................IIIIIIII......########',
      '..S...................##............C...IIIIIIII......########',
      '############WWWWWWWWWW##WWWWWWWWWW######IIIIIIII......########',
      '############WWWWWWWWWW##WWWWWWWWWW######IIIIIIIILLLLLL########',
      '##############################################################',
      '##############################################################',
    ],
  },
  {
    id: '20-4',
    world: 'dino',
    name: 'Amber Alert',
    type: 'collect',
    hint: 'Collect all the amber to open the door (look, there are bugs inside)! Use everything you know about Dinosaur Valley.',
    tarPits: [{ at: [5, 16], width: 10 }],
    geysers: [{ at: [18, 15] }],
    stompers: [{ at: [27, 8], to: 34 }],
    longNecks: [
      { at: [44, 11], to: 48 },
      { at: [59, 11], to: 55 },
    ],
    ferns: [{ at: [63, 11] }],
    map: [
      '..................................................................................',
      '..................................................................................',
      '..................................................................................',
      '..................................T...............................................',
      '..................................................................P...............',
      '..............................---..............................######.............',
      '.................................................................IIII.............',
      '.....................................P...........................IIII...T.........',
      '......................C.....P....................................IIII.............',
      '.................###################qqqqq........................IIII..X..X....E..',
      '...................IIIIII################........................IIII.......######',
      '...................IIIIII################........................IIII.......######',
      '...................IIIIII################...........P............IIII.......######',
      '...................IIIIII################......................C.IIII.......######',
      '...................IIIIII###################WWWWWWWW##WWWWWWWW###IIII.......######',
      '..S.......P........IIIIII###################WWWWWWWW##WWWWWWWW###IIIILLLLLLL######',
      '#####..........###################################################################',
      '##################################################################################',
    ],
  },
  // -------------------------------------------------------------- THE CASTLE
  {
    id: '21-1',
    world: 'castle',
    name: 'Drawbridge Over Troubled Water',
    type: 'normal',
    hint: "Don't fall in the moat! Cross the drawbridge while it's down: when its chains rattle, it's about to swing UP (and that hurts). Pull the lever to work the other one.",
    // The castle gate's drawbridge goes up and down on a timer; the keep's
    // drawbridge only comes down when you pull the lever by the pillar.
    drawbridges: [
      { at: [16, 10], length: 7, dir: 'left', down: 6 },
      { at: [35, 10], length: 7, dir: 'left', lever: [25, 8] },
    ],
    map: [
      '.................####...............##########',
      '.................####...............####.....#',
      '.................####...............####.....#',
      '.................####...............####.....#',
      '.................####T..............####.....#',
      '.................####--.............####.....#',
      '.................####...............####.....#',
      '............T....####...#...........####.....#',
      '........................#....................#',
      '..S...................C.#..................E.#',
      '##########.......############.......##########',
      '##########WWWWWWW############WWWWWWW##########',
      '##########WWWWWWW############WWWWWWW##########',
      '##########WWWWWWW############WWWWWWW##########',
      '##############################################',
    ],
  },
  {
    id: '21-2',
    world: 'castle',
    name: 'Siege the Day',
    type: 'normal',
    hint: 'Touch a catapult and it flings you across the room: WHOOSH! Watch out for catapults that throw boulders. When one cranks back, a boulder is coming!',
    catapults: [
      { at: [13, 11], dir: 'up-right', speed: 1400 },
      { at: [44, 1], dir: 'up-left', speed: 500, boulder: true },
      { at: [45, 1], dir: 'up-right', speed: 1100 },
    ],
    // The dumbwaiter brings you back up to the wall walk from the courtyard.
    dumbwaiters: [{ col: 29, from: 11, to: 4 }],
    map: [
      '............................................................',
      '..................................T.........................',
      '..........................................####...........E..',
      '........................#.#....C..........####......########',
      '........................#####.################......########',
      '........................####I.IIIIIIIIIIII####......########',
      '........................####..............####......########',
      '........................####..............####......########',
      '........................####..............####......########',
      '........................####..............####......########',
      '........................####..............####......########',
      '..S.....................####.......T......####......########',
      '################WWWWWWWW######################WWWWWW########',
      '################WWWWWWWW######################WWWWWW########',
      '################WWWWWWWW######################WWWWWW########',
      '############################################################',
    ],
  },
  {
    id: '21-3',
    world: 'castle',
    name: 'Axe Me Anything',
    type: 'normal',
    hint: 'Swinging axes and maces hurt: wait for one to swing away, then hurry under it! Portcullis gates rattle, then SLAM down. Go through while they are up.',
    // Every hall has something swinging in it, and every doorway has a gate.
    axes: [
      { at: [9, 9], swing: 1.25, period: 4 },
      { at: [19, 9], swing: 1.25, period: 3.5, offset: 1 },
      { at: [31, 3], kind: 'mace', swing: 1.25, period: 3.5 },
      { at: [22, 3], swing: 1.25, period: 4, offset: 2 },
    ],
    portcullises: [{ at: [32, 10] }, { at: [14, 4] }],
    // The dumbwaiter is the only way up to the top hall.
    dumbwaiters: [{ col: 38, from: 11, to: 6 }],
    boxItems: ['token'],
    map: [
      '############################################',
      '############################################',
      '#IIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIIII##',
      '#............###..........................##',
      '#.........................................##',
      '#..E.....................................M##',
      '#####################################I.I####',
      '#####################################I.I####',
      '#IIIIIIIIIIIIIIIIIIIIIIIIIIIIII###IIII.IIII#',
      '#..............................###.........#',
      '#..........................................#',
      '#.S................T...............C.......#',
      '############################################',
    ],
  },
  {
    id: '21-4',
    world: 'castle',
    name: 'Enter the Dragon',
    type: 'boss',
    hint: 'Collect the crown jewels, then face the Dragon! Use a catapult to land on him, climb around and WHACK his belly!',
    boss: 'dragon',
    // The Dragon flies along the throne room (at R), too high to reach without
    // a catapult. Beat him for the last crown jewel.
    arena: { from: [21, 4], to: [48, 13] },
    catapults: [
      { at: [24, 13], dir: 'up-right', speed: 1300 },
      { at: [44, 13], dir: 'up-left', speed: 1300 },
    ],
    // One jewel is in the vault behind the portcullis, one up in the gallery
    // (past the giant axe), and one on the stepping stone in the moat.
    portcullises: [{ at: [4, 12], height: 2 }],
    axes: [{ at: [8, 2], length: 5.5, swing: 0.9, period: 4.5 }],
    dumbwaiters: [{ col: 15, from: 13, to: 8 }],
    map: [
      '##################################################',
      '##################################################',
      '#...................##############################',
      '#...................IIIIIIIIIIIIIIIIIIIIIIIIIIIIII',
      '#...................I............................I',
      '#...................I............................I',
      '#...................I............................I',
      '#..P................I.............R..............I',
      '###############.....I............................I',
      '#IIIIIIIIIIIIII.....I............................I',
      '#...#...............I............................I',
      '#...#............................................I',
      '#................................................I',
      '#.P....S..P.......C............................E.I',
      '########WWXWW#####################################',
      '##################################################',
    ],
  },
];

export function levelIndex(id) {
  return LEVELS.findIndex(l => l.id === id);
}
