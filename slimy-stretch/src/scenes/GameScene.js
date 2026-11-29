import Phaser from 'phaser';
import {
  END_RADIUS,
  FLICK_SPEED,
  GAME_HEIGHT,
  GAME_WIDTH,
  ITEM_RADIUS,
  TILE,
} from '../logic/constants.js';
import { LEVELS, WORLDS } from '../levels/levels.js';
import { parseLevel } from '../logic/level.js';
import { Slime } from '../logic/slime.js';
import {
  buildLasers,
  chaserPosition,
  findHazard,
  laserState,
  touchedItems,
  touchingExit,
} from '../logic/hazards.js';
import { BOMB_FUSE, Boss, EXPLOSION_RADIUS, ROBOT_HEIGHT, ROBOT_WIDTH } from '../logic/boss.js';
import { BOULDER_RADIUS, CanyonStuff, windAmount } from '../logic/canyon.js';
import { Tongue, TONGUE_RADIUS } from '../logic/tongue.js';
import { CLAW_RADIUS, simulateShot, TONGUE_SORE_TIME, WarehouseStuff } from '../logic/warehouse.js';
import { TileKind } from '../logic/level.js';
import { batPosition, CaveStuff, PICK_RADIUS, pickaxe } from '../logic/cave.js';
import { BLOB_RADIUS, SlimeShots } from '../logic/slimeShot.js';
import { CRYSTAL_WIDTH, CrystalBoss, SHARD_RADIUS } from '../logic/crystalBoss.js';
import {
  CHEST_TOKENS,
  CRAB_RADIUS,
  GULL_GRAB_RADIUS,
  IslandStuff,
  WAVE_DEPTH,
  waveState,
} from '../logic/island.js';
import {
  JungleStuff,
  LOG_WIDTH,
  MONKEY_RADIUS,
  SNAKE_RADIUS,
  vineTip,
  ZIP_GRIP,
} from '../logic/jungle.js';
import { FactoryStuff } from '../logic/factory.js';
import { SkyStuff } from '../logic/sky.js';
import { SpaceStuff } from '../logic/space.js';
import { BigMachine } from '../logic/bigMachine.js';
import { CandyStuff } from '../logic/candy.js';
import { HauntedStuff } from '../logic/haunted.js';
import { ComputerStuff } from '../logic/computer.js';
import { KingClaw } from '../logic/kingClaw.js';
import { RobotsStuff } from '../logic/robots.js';
import { BoxerBoss } from '../logic/boxerBoss.js';
import { ToysStuff } from '../logic/toys.js';
import { ForestStuff } from '../logic/forest.js';
import { KitchenStuff } from '../logic/kitchen.js';
import { PyramidStuff } from '../logic/pyramid.js';
import { DinoStuff } from '../logic/dino.js';
import { CastleStuff } from '../logic/castle.js';
import { DragonBoss } from '../logic/dragonBoss.js';
import { SlimeArmor } from '../logic/slimeArmor.js';
import { BombirdBoss } from '../logic/bombirdBoss.js';
import { SlimeJet } from '../logic/slimeJet.js';
import { MegaSlime, parkSlime, shrinkBack, smashBlock, smashEnemies } from '../logic/megaSlime.js';
import { SuperStretch } from '../logic/superStretch.js';
import { SAFE_TIME } from '../logic/split.js';
import { drawScale, reachScale, REGULAR, SlimePieces } from '../logic/sizes.js';
import {
  hasCaveRewards,
  hasMegaSlime,
  hasSlimeArmor,
  hasSlimeJet,
  hasSplit,
  hasSuperStretch,
  hasTongue,
  loadProgress,
  recordFinish,
  saveProgress,
  scoreLevel,
} from '../logic/progress.js';
import { playMusic, sfx, unlockAudio } from '../audio/sound.js';
import {
  drawBackdrop,
  drawBackground,
  drawBelt,
  drawBox,
  drawBridge,
  drawCardboard,
  drawCrumble,
  drawFlower,
  drawHammock,
  drawFluids,
  drawLeafyTrap,
  drawTippingLeaf,
  drawTiles,
  THEMES,
} from '../render/theme.js';
import { SlimeView } from '../render/slimeView.js';
import { drawBigMachine, drawFactory } from '../render/factoryView.js';
import { drawSky, drawSkyBehind, drawSkyTiles } from '../render/skyView.js';
import { drawSpace, drawSpaceBehind, drawSpaceTiles, drawZeroGZones } from '../render/spaceView.js';
import { drawCandy, drawCandyTiles, drawIcedWalls, drawKingClaw } from '../render/candyView.js';
import { drawHauntedBehind, drawHauntedOver, drawHauntedTiles } from '../render/hauntedView.js';
import {
  drawComputerBehind,
  drawComputerOver,
  drawComputerTiles,
  drawFirewall,
} from '../render/computerView.js';
import {
  drawBoxer,
  drawMegaSlime,
  drawRobotsBehind,
  drawRobotsOver,
  drawRobotsTiles,
} from '../render/robotsView.js';
import { drawBear, drawToysBehind, drawToysOver, drawToysTiles } from '../render/toysView.js';
import { drawForestBehind, drawForestOver, drawForestTiles } from '../render/forestView.js';
import {
  drawBombird,
  drawGiantShot,
  drawKitchenBehind,
  drawKitchenOver,
  drawKitchenTiles,
  drawSlimeJet,
} from '../render/kitchenView.js';
import {
  drawCollapse,
  drawPyramidBehind,
  drawPyramidOver,
  drawPyramidTiles,
} from '../render/pyramidView.js';
import { drawDinoBehind, drawDinoOver, drawDinoTiles } from '../render/dinoView.js';
import {
  castleTorchSpots,
  drawCastleBehind,
  drawCastleOver,
  drawCastleTiles,
  drawDragon,
  drawSlimeArmor,
} from '../render/castleView.js';
import {
  makeButton,
  makeHoldButton,
  makeIconButton,
  makeMuteButton,
  textStyle,
} from '../render/ui.js';

// Add ?all to the address to unlock every level (and the tongue) for testing.
const UNLOCK_ALL = typeof location !== 'undefined' && /[?&]all\b/.test(location.search);

export const KEY_TINTS = { red: 0xff3b3b, blue: 0x3a8bff, yellow: 0xffd020 };

// How long the screen shakes while a secret door slides open (milliseconds).
const DOOR_SHAKE = 1200;

// What collect levels have you collect in each world.
const PRIZES = {
  lab: { texture: 'core', name: 'power core', label: 'Cores' },
  island: { texture: 'pearl', name: 'pearl', label: 'Pearls' },
  jungle: { texture: 'idol', name: 'golden idol', label: 'Idols' },
  sky: { texture: 'star', name: 'star', label: 'Stars' },
  space: { texture: 'spacecrystal', name: 'space crystal', label: 'Crystals' },
  candy: { texture: 'candy', name: 'wrapped candy', label: 'Candies' },
  haunted: { texture: 'pumpkin', name: 'pumpkin', label: 'Pumpkins' },
  computer: { texture: 'microchip', name: 'microchip', label: 'Chips' },
  forest: { texture: 'honey', name: 'honey jar', label: 'Honey' },
  kitchen: { texture: 'goldenegg', name: 'golden egg', label: 'Eggs' },
  dino: { texture: 'amber', name: 'amber chunk', label: 'Amber' },
  castle: { texture: 'jewel', name: 'crown jewel', label: 'Jewels' },
};

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('Game');
  }

  init(data) {
    this.levelIndex = data.levelIndex ?? 0;
  }

  create() {
    this.def = LEVELS[this.levelIndex];
    this.level = parseLevel(this.def);
    this.themeName = WORLDS.find(w => w.id === this.def.world).theme;
    this.theme = THEMES[this.themeName];
    this.status = 'playing';
    this.time_ = 0; // seconds since the level (or last respawn) started, for lasers/chasers
    this.clock = 0; // total seconds spent on the level, for the score
    this.deaths = 0;
    this.checkpoint = null;
    this.heldBomb = null;
    this.lockedMessageTimer = 0;

    playMusic(this.def.type === 'boss' ? 'boss' : this.themeName);
    this.factory = new FactoryStuff(this.level);
    this.sky = new SkyStuff(this.level);
    this.space = new SpaceStuff(this.level, this.sky);
    this.candy = new CandyStuff(this.level);
    this.haunted = new HauntedStuff(this.level, this.sky);
    this.computer = new ComputerStuff(this.level, this.sky);
    this.robots = new RobotsStuff(this.level, this.sky);
    this.toys = new ToysStuff(this.level, this.sky);
    this.forest = new ForestStuff(this.level);
    this.kitchen = new KitchenStuff(this.level);
    this.pyramid = new PyramidStuff(this.level);
    // Torches on the walls and torch fire are just in the pyramid.
    this.pyramid.decor = this.themeName === 'pyramid';
    this.dino = new DinoStuff(this.level);
    this.castle = new CastleStuff(this.level);
    // Torches on the walls are just in the castle.
    this.castle.torches = this.themeName === 'castle' ? castleTorchSpots(this.level) : [];
    this.isBoss = this.def.type === 'boss';

    drawBackground(this, this.theme);
    drawBackdrop(this, this.level, this.theme, this.themeName);
    drawZeroGZones(this.add.graphics().setDepth(-4), this.level);
    drawTiles(this, this.level, this.theme, this.themeName);
    this.dynGfx = this.add.graphics().setDepth(1); // crumbling rocks, metal boxes
    this.fluidGfx = this.add.graphics().setDepth(5);
    this.fxGfx = this.add.graphics().setDepth(8);
    this.overGfx = this.add.graphics().setDepth(12);

    this.lasers = buildLasers(this.level);
    this.chaser = this.def.chaser || null;
    this.canyon = new CanyonStuff(this.level);
    this.warehouse = new WarehouseStuff(this.level);
    this.aiming = false;
    this.aimPath = null;
    this.bombBlasts = [];
    this.belts = [];
    this.swingTiles = []; // rope bridges, hammocks and flowers, which sag under the slime
    this.level.tiles.forEach((row, r) =>
      row.forEach((kind, c) => {
        if (kind === TileKind.BELT_RIGHT || kind === TileKind.BELT_LEFT) {
          this.belts.push({ col: c, row: r, dir: kind === TileKind.BELT_RIGHT ? 1 : -1 });
        }
        if (kind === TileKind.BRIDGE || kind === TileKind.HAMMOCK || kind === TileKind.FLOWER) {
          this.swingTiles.push({ col: c, row: r, kind });
        }
      })
    );
    this.tongue = new Tongue();
    this.tongueArmed = false;
    this.hasTongue = UNLOCK_ALL || hasTongue(loadProgress());
    // Rewards for beating the crystal robot.
    this.hasCaveRewards = UNLOCK_ALL || hasCaveRewards(loadProgress());
    this.shots = new SlimeShots();
    this.shotArmed = false;
    this.windWasBlowing = false;
    this.windStreaks = [];
    this.windGfx = this.add.graphics().setScrollFactor(0).setDepth(150);
    this.island = new IslandStuff(this.level);
    this.waveWasWarning = false;
    this.jungle = new JungleStuff(this.level);
    this.pumping = false; // dragging to pump a vine
    this.tongueBanana = false; // a banana on the end of the tongue
    this.hintsShown = new Set();
    this.createItems();

    // All your pieces of slime (see sizes.js). `this.slime` is always the
    // piece you're moving; each piece (and copy of you) gets its own view.
    this.pieces = new SlimePieces(new Slime(this.level.start));
    this.slimeViews = new Map();
    this.cave = new CaveStuff(this.level, this.canyon);
    this.crystal = this.isBoss && this.def.boss === 'crystal' ? new CrystalBoss(this.level) : null;
    this.bigMachine =
      this.isBoss && this.def.boss === 'machine' ? new BigMachine(this.level) : null;
    this.kingClaw = this.isBoss && this.def.boss === 'kingclaw' ? new KingClaw(this.level) : null;
    this.boxer =
      this.isBoss && this.def.boss === 'boxer' ? new BoxerBoss(this.level, this.canyon) : null;
    this.bombird = this.isBoss && this.def.boss === 'bombird' ? new BombirdBoss(this.level) : null;
    this.dragon = this.isBoss && this.def.boss === 'dragon' ? new DragonBoss(this.level) : null;
    this.boss =
      this.isBoss &&
      !this.crystal &&
      !this.bigMachine &&
      !this.kingClaw &&
      !this.boxer &&
      !this.bombird &&
      !this.dragon
        ? new Boss(this.level)
        : null;
    if ((this.boxer || this.bombird || this.dragon) && this.level.exit) {
      this.addCrateCore();
    }
    // Split (the reward for beating the big machine): getting hurt splits the
    // slime in two instead of killing it.
    this.hasSplit = UNLOCK_ALL || hasSplit(loadProgress());
    // With Split, the size system decides what getting hurt does (see sizes.js).
    this.safeTime = 0;
    this.baseReach = this.slime.reach;
    // Super Stretch (the reward for beating King Claw): stretch super far to a wall.
    this.hasSuperStretch = UNLOCK_ALL || hasSuperStretch(loadProgress());
    this.superStretch = new SuperStretch();
    this.superArmed = false;
    // Mega Slime (the reward for beating Boxer Bot): a giant slime person for 12 seconds.
    this.hasMegaSlime = UNLOCK_ALL || hasMegaSlime(loadProgress());
    this.mega = new MegaSlime();
    this.megaGfx = this.add.graphics().setDepth(10);
    this.megaHeld = { left: false, right: false };
    this.megaHurt = null;
    this.megaKeys = this.input.keyboard ? this.input.keyboard.createCursorKeys() : null;
    // Slime Jet (the reward for beating the Fried Bombird): fly for 10 seconds.
    this.hasSlimeJet = UNLOCK_ALL || hasSlimeJet(loadProgress());
    this.jet = new SlimeJet();
    this.jetHeld = { left: false, right: false, up: false };
    this.jetSprayTimer = 0;
    // Slime Armor (the reward for beating the Dragon): blocks one hit each life.
    this.hasArmor = UNLOCK_ALL || hasSlimeArmor(loadProgress());
    this.armor = new SlimeArmor(this.hasArmor);
    this.armorGfx = this.add.graphics().setDepth(10.5);
    this.blasts = [];
    this.createDarkness();
    this.bombSprites = new Map();

    this.setupCamera();
    this.createHud();
    this.setupInput();

    if (this.def.hint) {
      this.showBanner(this.def.hint, 4500);
    }
  }

  // ------------------------------------------------------------------ setup

  createItems() {
    const level = this.level;
    // Things inside metal boxes stay hidden until the box is eaten.
    const hidden = item => item.inBox !== undefined;
    this.tokens = level.tokens.map(t => {
      const sprite = this.add.image(t.x, t.y, 'token').setDepth(6).setVisible(!hidden(t));
      this.tweens.add({ targets: sprite, scaleX: 0.2, yoyo: true, repeat: -1, duration: 600 });
      return { ...t, sprite, taken: false };
    });
    // On the island you collect pearls instead of power cores, in the jungle
    // golden idols, and in the sky stars.
    const prize = PRIZES[this.themeName] || PRIZES.lab;
    this.coreName = prize.name;
    this.coreLabel = prize.label;
    this.cores = level.cores.map(c => {
      const sprite = this.add.image(c.x, c.y, prize.texture).setDepth(6).setVisible(!hidden(c));
      this.tweens.add({ targets: sprite, y: c.y - 6, yoyo: true, repeat: -1, duration: 800 });
      return { ...c, sprite, taken: false };
    });
    this.chestSprites = this.island.chests.map(c => {
      const sprite = this.add.image(c.x, c.y + 6, 'chest').setDepth(6);
      this.tweens.add({ targets: sprite, angle: 4, yoyo: true, repeat: -1, duration: 900 });
      return sprite;
    });
    this.keySprites = this.canyon.keys.map(k => {
      const sprite = this.add
        .image(k.x, k.y, 'key')
        .setDepth(6)
        .setTint(KEY_TINTS[k.color])
        .setVisible(!hidden(k));
      this.tweens.add({ targets: sprite, angle: 12, yoyo: true, repeat: -1, duration: 700 });
      return sprite;
    });
    this.checkpoints = level.checkpoints.map(c => {
      const sprite = this.add.image(c.x, c.y, 'flag-off').setDepth(4);
      return { ...c, sprite, active: false };
    });
    if (level.exit) {
      // The door stays locked until you have every power core (pearl, star...).
      const locked = this.cores.length > 0;
      this.door = this.add
        .image(level.exit.x, level.exit.y + TILE / 2, locked ? 'door-locked' : 'door-open')
        .setOrigin(0.5, 1)
        .setDepth(3);
    }
  }

  /**
   * Boxer Bot's crate holds the last power core of his level: it only shows
   * up (and counts as collected) once you eat the crate.
   */
  addCrateCore() {
    const prize = PRIZES[this.themeName] || PRIZES.lab;
    const sprite = this.add.image(0, 0, prize.texture).setDepth(6).setVisible(false);
    this.crateCore = { x: 0, y: 0, inBox: 'crate', sprite, taken: false };
    this.cores.push(this.crateCore);
  }

  setupCamera() {
    const cam = this.cameras.main;
    const { pixelWidth: w, pixelHeight: h } = this.level;
    // Small levels sit in the middle of the screen.
    const bx = w < GAME_WIDTH ? -(GAME_WIDTH - w) / 2 : 0;
    const by = h < GAME_HEIGHT ? -(GAME_HEIGHT - h) / 2 : 0;
    cam.setBounds(bx, by, Math.max(w, GAME_WIDTH), Math.max(h, GAME_HEIGHT));
    this.camTarget = this.add.zone(this.level.start.x, this.level.start.y, 1, 1);
    cam.startFollow(this.camTarget, true, 0.12, 0.12);
    cam.centerOn(this.level.start.x, this.level.start.y);
  }

  createHud() {
    const world = WORLDS.findIndex(w => w.id === this.def.world) + 1;
    this.add
      .text(20, 16, `${this.def.id}  ${this.def.name}`, textStyle(26, '#ffffff'))
      .setScrollFactor(0)
      .setDepth(200);
    this.hudItems = this.add
      .text(20, 52, '', textStyle(24, '#ffe066'))
      .setScrollFactor(0)
      .setDepth(200);
    this.worldNumber = world;
    makeIconButton(this, GAME_WIDTH - 50, 50, '☰', () => this.scene.start('Levels'));
    makeIconButton(this, GAME_WIDTH - 125, 50, '↻', () => this.restartLevel());
    makeMuteButton(this, GAME_WIDTH - 200, 50);
    if (this.hasTongue) {
      this.tongueButton = makeIconButton(this, GAME_WIDTH - 60, GAME_HEIGHT - 60, '👅', () =>
        this.armTongue(!this.tongueArmed)
      );
    }
    if (this.hasCaveRewards) {
      this.shotButton = makeIconButton(this, GAME_WIDTH - 140, GAME_HEIGHT - 60, '💧', () =>
        this.armShot(!this.shotArmed)
      );
    }
    if (this.hasSuperStretch) {
      this.superButton = makeIconButton(this, GAME_WIDTH - 220, GAME_HEIGHT - 60, '🎯', () =>
        this.armSuper(!this.superArmed)
      );
    }
    if (this.hasMegaSlime) {
      this.megaButton = makeIconButton(this, GAME_WIDTH - 300, GAME_HEIGHT - 60, '💪', () =>
        this.startMega()
      );
      // Walk and jump buttons, only there while you're Mega.
      const held = side => down => {
        this.megaHeld[side] = down;
      };
      this.megaControls = [
        makeHoldButton(this, 100, GAME_HEIGHT - 110, '◀', held('left')),
        makeHoldButton(this, 250, GAME_HEIGHT - 110, '▶', held('right')),
        makeHoldButton(
          this,
          GAME_WIDTH - 110,
          GAME_HEIGHT - 200,
          '⬆',
          down => down && this.mega.jump(this.level),
          130
        ),
      ];
      this.showMegaControls(false);
    }
    if (this.hasSlimeJet) {
      this.jetButton = makeIconButton(this, GAME_WIDTH - 380, GAME_HEIGHT - 60, '🚀', () =>
        this.startJet()
      );
      // Steer and fly buttons, only there while the jet is on (hold them down).
      const held = side => down => {
        this.jetHeld[side] = down;
      };
      this.jetControls = [
        makeHoldButton(this, 100, GAME_HEIGHT - 110, '◀', held('left')),
        makeHoldButton(this, 250, GAME_HEIGHT - 110, '▶', held('right')),
        makeHoldButton(this, GAME_WIDTH - 110, GAME_HEIGHT - 200, '⬆', held('up'), 130),
      ];
      this.showJetControls(false);
    }

    if (this.hasArmor) {
      // 🛡️ while you're wearing Slime Armor.
      this.armorHud = this.add
        .text(20, 86, '🛡️', textStyle(26, '#9adcff'))
        .setScrollFactor(0)
        .setDepth(200);
    }

    if (this.isBoss) {
      this.bossBar = this.add.graphics().setScrollFactor(0).setDepth(200);
      this.add
        .text(GAME_WIDTH / 2, 100, this.bossName(), textStyle(22, '#ff8080'))
        .setOrigin(0.5)
        .setScrollFactor(0)
        .setDepth(200);
    }
    this.updateHud();
  }

  /** The boss's name, for the boss bar. */
  bossName() {
    if (this.crystal) {
      return 'CRYSTAL ROBOT';
    }
    if (this.bigMachine) {
      return 'BIG MACHINE';
    }
    if (this.boxer) {
      return 'BOXER BOT';
    }
    if (this.bombird) {
      return 'THE FRIED BOMBIRD';
    }
    if (this.dragon) {
      return 'THE DRAGON';
    }
    return this.kingClaw ? 'KING CLAW' : 'ROBOT';
  }

  /** Tap 💪: turn into Mega Slime, if it's rested and there's room. */
  startMega() {
    if (this.status !== 'playing' || this.mega.active) {
      return;
    }
    const nope = message => {
      sfx.locked();
      if (message) {
        this.showBanner(message, 1600);
      }
    };
    if (!this.mega.ready) {
      nope(null);
      return;
    }
    if (this.jet.active) {
      nope("You can't go MEGA while you're flying!");
      return;
    }
    if (this.pieces.count > 1) {
      nope('Bring your pieces together first!');
      return;
    }
    if (this.slime.frozen || this.slime.glued) {
      nope("You can't go MEGA right now!");
      return;
    }
    if (!this.mega.start(this.level, this.slime.center)) {
      nope('No room to go MEGA here!');
      return;
    }
    // Everything else stops: no stretching, tongue or slime shots while you're a giant.
    this.activePointer = null;
    this.pumping = false;
    this.tongue.state = 'idle';
    this.armTongue(false);
    if (this.shotButton) {
      this.armShot(false);
    }
    if (this.superButton) {
      this.armSuper(false);
    }
    this.superStretch.cancel();
    parkSlime(this.mega, this.slime);
    this.showMegaControls(true);
    sfx.mega();
    this.cameras.main.shake(300, 0.01);
    this.hintOnce('mega', 'MEGA SLIME! Walk with ◀ ▶ and jump with ⬆. Nothing can hurt you!', 2600);
  }

  /** Tap 🚀: turn on Slime Jet, if it's rested. */
  startJet() {
    if (this.status !== 'playing' || this.jet.active) {
      return;
    }
    const nope = message => {
      sfx.locked();
      if (message) {
        this.showBanner(message, 1600);
      }
    };
    if (!this.jet.ready) {
      nope(null);
      return;
    }
    if (this.mega.active) {
      nope("Mega Slime can't fly! Wait until you're a slime again.");
      return;
    }
    if (this.pieces.count > 1) {
      nope('Bring your pieces together first!');
      return;
    }
    if (!this.jet.start(this.level, this.slime)) {
      nope("You can't fly right now!");
      return;
    }
    // No stretching, tongue, normal shots or Super Stretch while you fly: tapping
    // fires GIANT slime shots instead.
    this.activePointer = null;
    this.pumping = false;
    this.tongue.state = 'idle';
    this.armTongue(false);
    if (this.shotButton) {
      this.armShot(false);
    }
    if (this.superButton) {
      this.armSuper(false);
    }
    this.superStretch.cancel();
    this.showJetControls(true);
    sfx.jetOn();
    this.hintOnce(
      'jet',
      'SLIME JET! Hold ⬆ to fly, ◀ ▶ to steer. Tap anywhere for GIANT slime shots!',
      2800
    );
  }

  /** Slime Jet wore off (or you got hurt): gravity is back. */
  endJet(message = true) {
    this.showJetControls(false);
    if (message) {
      sfx.shrink();
      this.showBanner('The jet ran out! Gravity is back.', 1600);
    }
  }

  showJetControls(visible) {
    for (const button of this.jetControls || []) {
      button.release();
      button.setVisible(visible);
      if (visible) {
        button.setInteractive();
      } else {
        button.disableInteractive();
      }
    }
    this.jetHeld = { left: false, right: false, up: false };
  }

  updateJetButton() {
    if (!this.jetButton) {
      return;
    }
    const jet = this.jet;
    let label = '🚀';
    if (jet.active) {
      label = `${Math.ceil(jet.timeLeft)}`;
    } else if (jet.cooldown > 0) {
      label = `${Math.ceil(jet.cooldown)}`;
    }
    if (this.jetButton.label.text !== label) {
      this.jetButton.label.setText(label);
      this.jetButton.setAlpha(jet.cooldown > 0 ? 0.5 : jet.active ? 1 : 0.85);
    }
  }

  /** Fly with Slime Jet for a frame (before the slime moves). */
  updateJet(dt) {
    const jet = this.jet;
    const keys = this.megaKeys;
    const down = key => keys !== null && key && key.isDown;
    jet.input.left = this.jetHeld.left || down(keys && keys.left);
    jet.input.right = this.jetHeld.right || down(keys && keys.right);
    jet.input.up = this.jetHeld.up || down(keys && keys.up) || down(keys && keys.space);
    if (jet.update(dt, this.level, this.slime)) {
      this.endJet();
      return;
    }
    this.jetSprayTimer -= dt;
    if (jet.input.up && this.jetSprayTimer <= 0) {
      sfx.jetSpray();
      this.jetSprayTimer = 0.15;
    }
  }

  /** Mega Slime wore off: back to a slime, but a double size one. */
  endMega() {
    shrinkBack(this.mega, this.pieces);
    this.syncSlimeViews();
    this.showMegaControls(false);
    this.megaGfx.clear();
    sfx.shrink();
    this.showBanner('Back to slime... DOUBLE SIZE until you get hurt! 💪', 2200);
  }

  showMegaControls(visible) {
    for (const button of this.megaControls || []) {
      button.release();
      button.setVisible(visible);
      if (visible) {
        button.setInteractive();
      } else {
        button.disableInteractive();
      }
    }
    this.megaHeld = { left: false, right: false };
  }

  updateMegaButton() {
    if (!this.megaButton) {
      return;
    }
    const mega = this.mega;
    let label = '💪';
    if (mega.active) {
      label = `${Math.ceil(mega.timeLeft)}`;
    } else if (mega.cooldown > 0) {
      label = `${Math.ceil(mega.cooldown)}`;
    }
    if (this.megaButton.label.text !== label) {
      this.megaButton.label.setText(label);
      this.megaButton.setAlpha(mega.cooldown > 0 ? 0.5 : mega.active ? 1 : 0.85);
    }
  }

  armSuper(armed) {
    if (armed && !this.superStretch.ready) {
      sfx.locked();
      return;
    }
    this.superArmed = armed;
    if (armed) {
      this.armTongue(false);
      if (this.shotButton) {
        this.armShot(false);
      }
    }
    this.superButton.setScale(armed ? 1.25 : 1);
  }

  updateSuperButton() {
    if (!this.superButton) {
      return;
    }
    const cooldown = this.superStretch.cooldown;
    const label = cooldown > 0 ? `${Math.ceil(cooldown)}` : '🎯';
    if (this.superButton.label.text !== label) {
      this.superButton.label.setText(label);
      this.superButton.setAlpha(cooldown > 0 ? 0.5 : 0.85);
    }
  }

  armShot(armed) {
    if (armed && !this.shots.canFire(this.island.lost)) {
      sfx.locked();
      this.showBanner(
        this.island.lost
          ? "You're too small to shoot! Find your missing slime blobs."
          : 'All 3 slime blobs are out. Touch one to get it back!',
        1800
      );
      return;
    }
    this.shotArmed = armed;
    if (armed) {
      this.armTongue(false);
      if (this.superButton && this.superArmed) {
        this.armSuper(false);
      }
    }
    this.shotButton.setScale(armed ? 1.25 : 1);
  }

  armTongue(armed) {
    if (armed && this.tongue.sore > 0) {
      sfx.locked();
      return;
    }
    this.tongueArmed = armed;
    if (armed && this.superButton && this.superArmed) {
      this.armSuper(false);
    }
    if (this.tongueButton) {
      this.tongueButton.setScale(armed ? 1.25 : 1);
      this.tongueButton.setAlpha(armed ? 1 : 0.85);
    }
  }

  /** Tokens collected so far (a treasure chest counts as 10). */
  tokenCount() {
    const chests = this.island.chests.filter(c => c.taken).length;
    return this.tokens.filter(t => t.taken).length + chests * CHEST_TOKENS;
  }

  tokenTotal() {
    return this.tokens.length + this.island.chests.length * CHEST_TOKENS;
  }

  updateHud() {
    const parts = [];
    if (this.tokenTotal()) {
      parts.push(`Tokens ${this.tokenCount()}/${this.tokenTotal()}`);
    }
    if (this.cores.length) {
      const got = this.cores.filter(c => c.taken).length;
      parts.push(`${this.coreLabel} ${got}/${this.cores.length}`);
    }
    this.hudItems.setText(parts.join('    '));
  }

  setupInput() {
    this.input.on('pointerdown', (pointer, over) => {
      unlockAudio();
      // (While you're Mega Slime, you walk and jump with the buttons instead.)
      if (this.status !== 'playing' || over.length > 0 || this.mega.active) {
        return;
      }
      if (this.jet.active) {
        // Flying with Slime Jet: tap to fire a GIANT slime shot (as many as you like).
        this.shots.fireGiant(this.slime.center, this.worldPoint(pointer));
        return;
      }
      this.activePointer = pointer;
      if (this.warehouse.inCannon !== null) {
        // In a cannon: dragging aims it, letting go fires.
        this.aiming = true;
        this.warehouse.aim(this.worldPoint(pointer));
        return;
      }
      if (this.sky.onKite) {
        // Holding a kite: tap anywhere to let go.
        this.sky.letGoKite(this.slime);
        this.activePointer = null;
        return;
      }
      if (this.superArmed) {
        // Super Stretch toward where you tapped.
        this.trySuperStretch(this.worldPoint(pointer));
        this.activePointer = null;
        return;
      }
      // On a vine you can still shoot and use your tongue.
      const onVine = this.jungle.onVine !== null;
      if (this.shotArmed && (!this.slime.frozen || onVine)) {
        // Fire a blob of slime toward where you tapped.
        this.shots.fire(
          this.slime.ends[this.slime.lead],
          this.worldPoint(pointer),
          this.island.lost
        );
        this.armShot(false);
        this.activePointer = null;
        return;
      }
      const free = !this.slime.isFalling && !this.slime.heldEnd && !this.slime.frozen;
      if (this.tongueArmed && free && this.space.carrying !== null) {
        // Carrying a moon rock: throw it where you tapped.
        this.space.throwRock(this.slime.ends[this.slime.lead], this.worldPoint(pointer));
        this.armTongue(false);
        this.activePointer = null;
        return;
      }
      if (this.tongueArmed && (free || onVine)) {
        // Shoot the tongue out of the slime's head instead of stretching.
        this.tongue.start(this.slime.ends[this.slime.lead], this.worldPoint(pointer));
        this.armTongue(false);
        return;
      }
      if (onVine) {
        // Swinging on a vine: drag to pump the swing, let go to fly off.
        this.pumping = true;
        return;
      }
      this.pickPiece(this.worldPoint(pointer));
      this.slime.grab(this.worldPoint(pointer), this.clock);
    });
    const release = pointer => {
      if (pointer !== this.activePointer) {
        return;
      }
      this.activePointer = null;
      if (this.status !== 'playing') {
        return;
      }
      if (this.aiming) {
        this.aiming = false;
        this.warehouse.aim(this.worldPoint(pointer));
        this.warehouse.fire(this.slime);
        this.aimPath = null;
        return;
      }
      if (this.pumping) {
        this.pumping = false;
        this.jungle.letGoVine(this.slime);
        return;
      }
      if (this.tongue.active) {
        this.tongue.release();
        return;
      }
      this.slime.moveFinger(this.worldPoint(pointer), this.clock);
      const velocity = this.slime.release(this.level);
      if (this.heldBomb) {
        const speed = Math.hypot(velocity.x, velocity.y);
        this.boss.releaseBomb(this.heldBomb, velocity, speed > FLICK_SPEED);
        this.heldBomb = null;
      }
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
  }

  /** Stretch super far to the wall at `p`, if the slime can see it in a straight line. */
  trySuperStretch(p) {
    this.armSuper(false);
    if (this.superStretch.start(this.level, this.slime, p)) {
      sfx.superStretch();
      return;
    }
    sfx.locked();
    this.showBanner(
      this.slime.glued || this.slime.isFalling || this.slime.frozen
        ? "You can't Super Stretch right now!"
        : 'Tap a wall you can see in a straight line!',
      1600
    );
  }

  /** The piece of slime you're moving right now. */
  get slime() {
    return this.pieces.active.slime;
  }

  /** In pieces, you move whichever piece is nearest your finger. */
  pickPiece(point) {
    // A piece riding a balloon, rainbow or kite (or carried along by a cable
    // or the mouse cursor) stays the one you're moving.
    const carried =
      this.computer.riding ||
      this.computer.inCursor !== null ||
      this.robots.riding ||
      this.robots.inArm !== null ||
      this.pyramid.inMummy !== null ||
      this.dino.onFern !== null ||
      this.castle.loaded !== null;
    if (this.pieces.count < 2 || this.slime.heldEnd || this.sky.ride || carried) {
      return;
    }
    this.pieces.pick(point);
  }

  worldPoint(pointer) {
    return this.cameras.main.getWorldPoint(pointer.x, pointer.y);
  }

  // ------------------------------------------------------------------- loop

  update(_t, delta) {
    const dt = Math.min(delta / 1000, 1 / 30);
    if (this.status === 'playing') {
      this.time_ += dt;
      this.clock += dt;
      if (this.activePointer && this.slime.heldEnd) {
        this.slime.moveFinger(this.worldPoint(this.activePointer), this.clock);
      }
      if (this.activePointer && this.tongue.state === 'out') {
        this.tongue.moveFinger(this.worldPoint(this.activePointer));
      }
      if (this.activePointer && this.aiming) {
        this.warehouse.aim(this.worldPoint(this.activePointer));
      }
      this.updateWind(dt);
      this.space.pullSlime(this.slime);
      this.kitchen.pullSlime(this.slime);
      this.mega.tick(dt);
      if (this.mega.active) {
        this.updateMega(dt);
      }
      this.jet.tick(dt);
      if (this.jet.active) {
        this.updateJet(dt);
      }
      this.slime.update(dt, this.level);
      this.warehouse.update(dt, this.slime);
      this.updateTongue(dt);
      const canyonHit = this.canyon.update(dt, this.slime);
      const caveHit = this.cave.update(dt, this.slime);
      const islandHit = this.island.update(dt, this.slime, this.time_);
      const finger =
        this.pumping && this.activePointer ? this.worldPoint(this.activePointer) : null;
      const jungleHit = this.jungle.update(dt, this.slime, finger);
      if (this.bigMachine && this.bigMachine.catchBlobs(this.shots.blobs)) {
        sfx.power();
        this.showBanner('The belt is going backwards! Wait for a bomb box to go in...', 2200);
      }
      const factoryHit = this.factory.update(dt, this.slime, this.shots.blobs);
      const skyHit = this.sky.update(dt, this.slime, this.shots.blobs, this.time_);
      const spaceHit = this.space.update(dt, this.slime, this.time_);
      const candyHit = this.candy.update(dt, this.slime, this.time_);
      const hauntedHit = this.haunted.update(dt, this.slime);
      const computerHit = this.computer.update(dt, this.slime, this.time_);
      const robotsHit = this.robots.update(dt, this.slime, this.time_);
      const toysHit = this.toys.update(dt, this.slime, this.time_);
      const forestHit = this.forest.update(dt, this.slime, this.time_);
      const kitchenHit = this.kitchen.update(dt, this.slime, this.time_);
      const pyramidHit = this.pyramid.update(dt, this.slime, this.time_);
      const dinoHit = this.dino.update(dt, this.slime, this.time_);
      const castleHit = this.castle.update(dt, this.slime, this.time_);
      this.superStretch.update(dt, this.level, this.slime);
      this.updateSuperButton();
      this.updateMegaButton();
      this.updateJetButton();
      if (this.kingClaw && this.kingClaw.catchBlobs(this.shots.blobs)) {
        sfx.chomp();
      }
      this.updateShots(dt);
      this.playFactorySounds();
      this.playSkySounds();
      this.playSpaceSounds();
      this.playCandySounds();
      this.playHauntedSounds();
      this.playComputerSounds();
      this.playRobotsSounds();
      this.playToysSounds(toysHit);
      this.playForestSounds(forestHit);
      this.playKitchenSounds(kitchenHit);
      this.playPyramidSounds(pyramidHit);
      this.playDinoSounds(dinoHit);
      this.playCastleSounds(castleHit);
      this.updateBigMachine(dt);
      this.playIslandSounds();
      this.playJungleSounds();
      this.playSlimeSounds();
      this.playCanyonSounds();
      this.playWarehouseSounds();
      this.playCaveSounds();
      this.updateBoss(dt);
      this.updateCrystal(dt);
      this.updateKingClaw(dt);
      this.updateBoxer(dt);
      this.updateBombird(dt);
      this.updateDragon(dt);
      this.checkPickups();
      this.checkExit(dt);
      const hazard = findHazard(this.level, this.slime, this.lasers, this.time_, this.chaser);
      // Mega Slime is invincible: only water (and the like) or falling out of the world get it.
      let hurt = this.mega.active
        ? this.megaHurt
        : hazard ||
          canyonHit ||
          caveHit ||
          islandHit ||
          jungleHit ||
          factoryHit ||
          skyHit ||
          spaceHit ||
          candyHit ||
          hauntedHit ||
          computerHit ||
          robotsHit ||
          toysHit ||
          forestHit ||
          kitchenHit ||
          pyramidHit ||
          dinoHit ||
          castleHit ||
          this.bossHurtSlime;
      this.armor.tick(dt);
      if (hurt && !this.mega.active && canyonHit !== 'boulder' && this.status === 'playing') {
        // Slime Armor blocks a hit (or the blink just after it broke ignores one).
        const kind = hazard || (typeof hurt === 'string' ? hurt : 'hit');
        if (this.armor.ignores(kind)) {
          hurt = null;
        } else if (this.armor.blocks(kind)) {
          this.breakArmor(kind);
          hurt = null;
        }
      }
      if (hurt && this.jet.active && this.status === 'playing') {
        // Getting hurt stops Slime Jet.
        this.jet.end(this.level, this.slime);
        this.endJet(false);
      }
      this.updateSplit(dt, !hurt);
      if (this.mega.active) {
        if (hurt && this.status === 'playing') {
          this.die();
        }
      } else if (canyonHit === 'boulder') {
        this.startCrush();
      } else if (hurt && this.status === 'playing') {
        if (hazard === 'chaser' && this.chaser.kind === 'bear') {
          this.showBanner('SQUISH! The giant teddy bear got you!', 1800);
        } else if (hazard === 'chaser' && this.chaser.kind === 'collapse') {
          this.showBanner('CRASH! The ceiling came down on you!', 1800);
        }
        this.hurtSlime();
        if (this.kingClaw && this.kingClaw.sendBack) {
          // After a chomp, King Claw spits you back out at the start.
          this.kingClaw.sendBack = false;
          if (this.status === 'playing') {
            this.slime.spawn(this.level.start);
          }
        }
        if (jungleHit === 'quicksand' && this.status === 'dying') {
          this.showBanner('Glug glug! The quicksand swallowed you.', 1800);
        }
      }
    } else if (this.status === 'crushed') {
      this.updateCrush(dt);
    } else if (this.boss) {
      // Keep explosions animating after the fight ends.
      this.boss.update(dt, this.slime);
    }
    this.blasts = this.blasts.filter(b => (b.age += dt) < 0.5);

    this.camTarget.setPosition(this.slime.center.x, this.slime.center.y);
    this.render(dt);
  }

  /** Walk, jump and smash things as Mega Slime (the slime itself rides along inside). */
  updateMega(dt) {
    const mega = this.mega;
    const keys = this.megaKeys;
    mega.input.left = this.megaHeld.left || (keys !== null && keys.left.isDown);
    mega.input.right = this.megaHeld.right || (keys !== null && keys.right.isDown);
    const justDown = key => key && Phaser.Input.Keyboard.JustDown(key);
    if (keys && (justDown(keys.up) || justDown(keys.space))) {
      mega.jump(this.level);
    }
    if (mega.update(dt, this.level, (col, row) => this.megaSmash(col, row))) {
      this.endMega();
      return;
    }
    parkSlime(mega, this.slime);
    // Boulders just bounce off a giant.
    this.canyon.crushedBy = null;
    const stuff = {
      island: this.island,
      jungle: this.jungle,
      computer: this.computer,
      space: this.space,
      robots: this.robots,
    };
    for (const hit of smashEnemies(mega.rect, stuff)) {
      sfx.smash();
      this.robotBurst(hit.x, hit.y);
    }
    // A rising flood is only a problem if it isn't lava.
    const flood =
      this.chaser && this.chaser.kind === 'rise'
        ? {
            y: chaserPosition(this.chaser, this.level, this.time_).y,
            lava: this.chaser.fluid === 'lava',
          }
        : null;
    this.megaHurt = mega.hurt(this.level, flood);
  }

  /** Mega Slime bumped into a breakable block: smash it! */
  megaSmash(col, row) {
    const stuff = {
      canyon: this.canyon,
      haunted: this.haunted,
      jungle: this.jungle,
      sky: this.sky,
    };
    const broke = smashBlock(this.level, col, row, stuff);
    if (!broke) {
      return false;
    }
    if (broke.kind === 'box') {
      this.revealBoxItems(broke.index);
    }
    sfx.smash();
    this.cameras.main.shake(100, 0.005);
    this.robotBurst((col + 0.5) * TILE, (row + 0.5) * TILE);
    return true;
  }

  /** A little burst of gears and nuts (robots and blocks getting smashed). */
  robotBurst(x, y) {
    for (const key of ['gear', 'nut']) {
      const bits = this.add.particles(x, y, key, {
        speed: { min: 100, max: 280 },
        angle: { min: 200, max: 340 },
        gravityY: 700,
        lifespan: 700,
        rotate: { min: 0, max: 360 },
        tint: key === 'gear' ? 0xb0bac6 : 0xffa020,
        emitting: false,
      });
      bits.setDepth(11);
      bits.explode(8);
      this.time.delayedCall(800, () => bits.destroy());
    }
  }

  updateWind(dt) {
    const wind = this.def.wind;
    const amount = windAmount(wind, this.time_);
    this.windAmount = amount;
    this.slime.wind.x = wind ? wind.dir * wind.strength * amount : 0;
    const blowing = amount > 0.05;
    if (blowing && !this.windWasBlowing) {
      sfx.wind();
    }
    this.windWasBlowing = blowing;
    // Dust and leaves flying across the screen.
    if (wind) {
      const spawn = amount * 60 * dt * 6;
      for (let i = 0; i < spawn; i++) {
        this.windStreaks.push({
          x: wind.dir > 0 ? -40 : GAME_WIDTH + 40,
          y: Math.random() * GAME_HEIGHT,
          leaf: Math.random() < 0.3,
        });
      }
      for (const s of this.windStreaks) {
        s.x += wind.dir * (500 + 900 * amount) * dt;
        s.y += Math.sin(s.x * 0.02) * 40 * dt;
      }
      this.windStreaks = this.windStreaks.filter(s => s.x > -60 && s.x < GAME_WIDTH + 60);
    }
  }

  updateTongue(dt) {
    this.tongue.tick(dt);
    this.updateTongueButton();
    if (this.tongueBanana && !this.tongue.active) {
      this.tongueBanana = false;
      this.eatBanana();
    }
    if (!this.tongue.active) {
      return;
    }
    const head = this.slime.ends[this.slime.lead];
    const eaten = this.tongue.update(dt, this.level, head, this.canyon.boxes);
    if (this.tongue.state === 'out' && this.jungle.catchBanana(this.tongue.tip, TONGUE_RADIUS)) {
      // Caught a flying banana! Pull it in and eat it.
      this.tongueBanana = true;
      this.tongue.release();
      sfx.grab();
    }
    if (this.tongue.state === 'out' && this.space.grabRock(this.tongue.tip)) {
      // Got a moon rock! The slime carries it around until you throw it.
      this.tongue.release();
      this.sky.checkSupport(this.slime);
    }
    if (this.tongue.state === 'out' && this.candy.lick(this.tongue.tip)) {
      // Licked a lollipop! Now you can stretch farther for a while.
      this.tongue.release();
    }
    if (this.tongue.state === 'out' && this.pieces.eatCopyAt(this.tongue.tip, TONGUE_RADIUS)) {
      // Gobbled up the old you! Now you're bigger (double size, if you were regular).
      this.tongue.release();
      this.syncSlimeViews();
      sfx.gulp();
      sfx.powerUp();
      const big = this.pieces.active.size > REGULAR;
      this.showBanner(
        big ? 'GULP! You ate the old you. DOUBLE SIZE! 💪' : 'GULP! You ate the old you!',
        2200
      );
    }
    if (
      this.dragon &&
      this.tongue.state === 'out' &&
      this.dragon.eatPlate(this.tongue.tip, TONGUE_RADIUS)
    ) {
      // Gobbled up the Dragon's chest plate: his belly is open to a whack!
      this.tongue.release();
      sfx.chomp();
      sfx.gulp();
      this.showBanner('GULP! You ate his chest plate! Now WHACK his belly!', 2200);
    }
    if (this.boxer && this.tongue.state === 'out') {
      if (this.boxer.eatCrate(this.tongue.tip)) {
        // Gobbled up the crate Boxer Bot left behind: the last power core!
        this.tongue.release();
        this.collectCrateCore();
      } else {
        const lick = this.boxer.lick(this.tongue.tip);
        if (lick) {
          this.tongue.release();
          if (lick === 'clang') {
            sfx.clang();
          } else if (lick === 'hit') {
            sfx.chomp();
          }
        }
      }
    }
    if (this.kingClaw && this.tongue.state === 'out' && this.kingClaw.eatHand(this.tongue.tip)) {
      // Gobbled up one of King Claw's hands!
      this.tongue.release();
    }
    if (this.crystal && this.tongue.state === 'out' && this.crystal.inRect(this.tongue.tip, 6)) {
      // Licking the crystal robot: if its armor is cracked, gobble an orb!
      if (this.crystal.eatOrb()) {
        sfx.chomp();
      } else {
        sfx.clang();
      }
      this.tongue.release();
    }
    const grabbed = this.tongue.carrying;
    if (grabbed !== null && this.canyon.boxes[grabbed].item === 'bomb') {
      // Surprise! A bomb box blows up on the tongue. It doesn't hurt the
      // slime, but the tongue is too sore to use for a while.
      this.canyon.eatBox(grabbed, this.slime);
      this.bombBlasts.push({ x: this.tongue.tip.x, y: this.tongue.tip.y, age: 0 });
      this.tongue.blowUp(TONGUE_SORE_TIME);
      sfx.explode();
      sfx.sore();
      this.cameras.main.shake(200, 0.008);
      this.showBanner('BOOM! A bomb box! Your tongue is too sore for 10 seconds.', 2200);
      return;
    }
    for (const e of this.tongue.takeEvents()) {
      if (e === 'tongue') {
        sfx.tongue();
      }
    }
    if (eaten === null) {
      return;
    }
    const item = this.canyon.eatBox(eaten, this.slime);
    const inside = list => list.find(it => it.inBox === eaten && !it.taken);
    if (item === 'token') {
      this.collect(inside(this.tokens));
      sfx.token();
    } else if (item === 'core') {
      this.collect(inside(this.cores));
      sfx.core();
      this.checkAllCores();
    }
  }

  /** Yum! A banana can give you back a missing piece of slime. */
  eatBanana() {
    sfx.yum();
    const got = this.jungle.eatBanana(this.island, this.shots);
    if (got === 'lost') {
      this.showBanner(
        this.island.lost ? 'Yum! You got some of your slime back!' : 'Yum! Back to full size!',
        1800
      );
    } else if (got === 'shot') {
      this.showBanner('Yum! A slime blob came back to you!', 1800);
    } else {
      this.showBanner('Yum! A tasty banana!', 1400);
    }
  }

  updateTongueButton() {
    if (!this.tongueButton) {
      return;
    }
    // Carrying a moon rock, the tongue button throws it.
    const ready = this.space.carrying !== null ? '🪨' : '👅';
    const label = this.tongue.sore > 0 ? `${Math.ceil(this.tongue.sore)}` : ready;
    if (this.tongueButton.label.text !== label) {
      this.tongueButton.label.setText(label);
      this.tongueButton.setAlpha(this.tongue.sore > 0 ? 0.5 : 0.85);
    }
  }

  updateShots(dt) {
    this.shots.update(dt, this.level, this.slime, blob => {
      // (Giant Slime Jet shots are bigger, so they hit things farther away.)
      const r = blob.r || BLOB_RADIUS;
      // A flying blob knocks down any stalactite it hits.
      for (const s of this.cave.stalactites) {
        if (s.state === 'hanging' && Math.hypot(blob.x - s.x, blob.y - s.y) < 22 + r) {
          this.cave.knockDown(s);
        }
      }
      // ...and flips crabs onto their backs.
      for (const crab of this.island.crabs) {
        if (Math.hypot(blob.x - crab.x, blob.y - crab.y) < CRAB_RADIUS + r + 4) {
          this.island.flipCrab(crab);
        }
      }
      // ...and scares monkeys.
      for (const m of this.jungle.monkeys) {
        if (Math.hypot(blob.x - m.x, blob.y - m.y) < MONKEY_RADIUS + r + 4) {
          this.jungle.scareMonkey(m);
        }
      }
      // ...and deletes computer viruses.
      this.computer.shootAt(blob);
      // ...and a giant one pops the Fried Bombird's eggs in mid-air.
      if (blob.giant && this.bombird) {
        this.bombird.shootEggs(blob);
      }
    });
    // Missing blobs, quicksand, tar, being split and carrying a moon rock all
    // cut how far you can stretch; a lollipop (or being double size) makes it longer.
    this.baseReach =
      this.shots.reach(this.island.lost) *
      this.jungle.reachScale *
      this.space.reachScale *
      this.candy.reachScale *
      this.dino.reachScale;
    this.slime.reach = this.baseReach * reachScale(this.pieces.active.size);
    for (const e of this.shots.takeEvents()) {
      if (e === 'shoot') {
        sfx.throwBomb();
      } else if (e === 'giantShoot') {
        sfx.giantShot();
      } else if (e === 'splat' || e === 'giantSplat') {
        sfx.splorch();
      } else if (e === 'absorb' || e === 'return') {
        sfx.grab();
      }
    }
  }

  playIslandSounds() {
    const { warn } = waveState(this.island.waves, this.time_);
    if (warn && !this.waveWasWarning) {
      sfx.wave();
    }
    this.waveWasWarning = warn;
    for (const e of this.island.takeEvents()) {
      if (e.type === 'rustle') {
        sfx.rustle();
      } else if (e.type === 'crack') {
        sfx.coconut();
      } else if (e.type === 'bonk') {
        sfx.bonk();
        this.showBanner('BONK! The coconut knocked out the crab!', 1600);
      } else if (e.type === 'flip') {
        sfx.bonk();
      } else if (e.type === 'bounce') {
        sfx.bounce();
      } else if (e.type === 'squawk') {
        sfx.squawk();
      } else if (e.type === 'gullGrab') {
        sfx.clawGrab();
      } else if (e.type === 'gullDrop') {
        sfx.clawDrop();
      } else if (e.type === 'barf') {
        sfx.barf();
        this.showBanner('BLECH! The seagull barfed you up. Find your missing slime!', 2200);
      } else if (e.type === 'absorb') {
        sfx.grab();
        if (!this.island.lost) {
          this.showBanner('Back to full size!', 1400);
        }
      }
    }
  }

  /** Show a tip the first time something happens in a level. */
  hintOnce(key, message, duration = 2000) {
    if (!this.hintsShown.has(key)) {
      this.hintsShown.add(key);
      this.showBanner(message, duration);
    }
  }

  playJungleSounds() {
    for (const e of this.jungle.takeEvents()) {
      if (e.type === 'quicksand') {
        sfx.gloop();
        this.hintOnce('quicksand', "Quicksand! You can't stretch far. Get out before you sink!");
      } else if (e.type === 'chatter') {
        sfx.chatter();
      } else if (e.type === 'throw') {
        sfx.whoosh();
      } else if (e.type === 'splat') {
        sfx.squish();
      } else if (e.type === 'scared') {
        sfx.eek();
      } else if (e.type === 'hiss') {
        sfx.hiss();
      } else if (e.type === 'snap') {
        sfx.snakeSnap();
      } else if (e.type === 'trap') {
        sfx.leafBreak();
        this.cameras.main.shake(150, 0.006);
        this.hintOnce('trap', 'It was a trap! Those leaves were hiding a snake pit.');
      } else if (e.type === 'vineGrab' || e.type === 'zipGrab') {
        // The finger that touched it doesn't count as letting go.
        this.activePointer = null;
        this.pumping = false;
        if (e.type === 'vineGrab') {
          if (e.chandelier) {
            sfx.chandelier();
          } else {
            sfx.vine();
          }
          this.hintOnce('vine', 'Drag sideways to swing higher. Let go to fly!', 2500);
        } else {
          sfx.zip();
        }
      } else if (e.type === 'vineLetGo') {
        sfx.wheee();
      } else if (e.type === 'zipDrop') {
        sfx.clawDrop();
      } else if (e.type === 'creak') {
        sfx.creak();
      } else if (e.type === 'tip') {
        sfx.whoosh();
      }
    }
  }

  playCaveSounds() {
    for (const e of this.cave.takeEvents()) {
      if (e.type === 'crack') {
        sfx.boulderCrack();
      } else if (e.type === 'shatter') {
        sfx.crumble();
      } else if (e.type === 'smash') {
        sfx.clang();
        this.revealBoxItems(e.box);
      } else if (e.type === 'ride' || e.type === 'push') {
        sfx.cannonIn();
      } else if (e.type === 'rideEnd') {
        sfx.land();
      }
    }
  }

  /** A pickaxe smashed a box: whatever was inside can now be picked up. */
  revealBoxItems(i) {
    for (const item of [...this.tokens, ...this.cores]) {
      if (item.inBox === i && !item.taken) {
        delete item.inBox;
        item.sprite.setVisible(true);
      }
    }
    this.canyon.keys.forEach((k, j) => {
      if (k.inBox === undefined && !k.taken && this.keySprites[j].active) {
        this.keySprites[j].setVisible(true);
      }
    });
    if (this.canyon.boxes[i].item === 'bomb') {
      this.blasts.push({ x: this.canyon.boxes[i].x, y: this.canyon.boxes[i].y, age: 0 });
      sfx.explode();
    }
  }

  updateCrystal(dt) {
    if (!this.crystal) {
      return;
    }
    if (this.crystal.update(dt, this.slime, this.cave.machines)) {
      this.bossHurtSlime = true;
    }
    for (const e of this.crystal.takeEvents()) {
      if (e === 'windup' || e === 'slamWindup') {
        sfx.jump();
      } else if (e === 'charge') {
        sfx.cannonFire();
      } else if (e === 'break') {
        sfx.crumble();
        sfx.clang();
        this.cameras.main.shake(300, 0.012);
        this.showBanner('CRACK! Quick, eat an orb with your tongue!', 1800);
      } else if (e === 'bonk') {
        sfx.thud();
      } else if (e === 'slam') {
        sfx.stomp();
        this.cameras.main.shake(250, 0.01);
      } else if (e === 'shoot') {
        sfx.robotThrow();
      } else if (e === 'regen') {
        sfx.shield();
        this.showBanner('Too slow! The armor grew back.', 1400);
      } else if (e === 'orb') {
        sfx.robotHurt();
        this.showBanner(
          this.crystal.phase === 2 ? 'Gulp! Now it can SLAM!' : 'Gulp! Now it shoots crystals!',
          1800
        );
      } else if (e === 'defeated') {
        sfx.robotHurt();
        this.status = 'won-wait';
        this.time.delayedCall(1200, () => this.win());
      }
    }
  }

  playWarehouseSounds() {
    for (const e of this.warehouse.takeEvents()) {
      if (e === 'enterCannon') {
        sfx.cannonIn();
        if (!this.cannonHintShown) {
          this.cannonHintShown = true;
          this.showBanner('Drag to aim, then let go to FIRE!', 2000);
        }
      } else if (e === 'fire') {
        sfx.cannonFire();
        this.cameras.main.shake(150, 0.006);
      } else if (e === 'clawGrab') {
        sfx.clawGrab();
      } else if (e === 'clawDrop') {
        sfx.clawDrop();
      }
    }
  }

  playCanyonSounds() {
    for (const e of this.canyon.takeEvents()) {
      if (e === 'shake') {
        sfx.rumble();
      } else if (e === 'crumble') {
        sfx.crumble();
        this.cameras.main.shake(120, 0.004);
      } else if (e === 'key') {
        sfx.key();
        const color = this.canyon.carried[this.canyon.carried.length - 1];
        this.showBanner(`You got the ${color} key!`, 1600);
      } else if (e === 'gateOpen') {
        sfx.gateOpen();
        this.showBanner('The laser gate turned off!', 1600);
      } else if (e === 'eat') {
        sfx.chomp();
      } else if (e === 'boulder') {
        sfx.boulderCrack();
      } else if (e === 'thud') {
        sfx.thud();
        this.cameras.main.shake(150, 0.005);
      }
    }
    this.canyon.keys.forEach((k, i) => {
      if (k.taken && this.keySprites[i].active) {
        this.keySprites[i].destroy();
      }
    });
  }

  /** A boulder landed on the slime: it gets pushed down, then squished. */
  startCrush() {
    this.status = 'crushed';
    this.crushTime = 0;
    this.activePointer = null;
    this.tongue.state = 'idle';
    this.crushLastY = this.canyon.crushedBy.y;
  }

  updateCrush(dt) {
    this.crushTime += dt;
    this.canyon.updateBoulders(dt, this.slime);
    const b = this.canyon.crushedBy;
    const dy = b.y - this.crushLastY;
    this.crushLastY = b.y;
    for (const end of this.slime.ends) {
      end.y += dy;
    }
    if (b.state !== 'falling' || this.crushTime > 1) {
      this.die();
    }
  }

  playSlimeSounds() {
    for (const e of this.slime.takeEvents()) {
      if (e === 'grab') {
        sfx.grab();
      } else if (e === 'stick') {
        sfx.splorch();
      } else if (e === 'snap') {
        sfx.boing();
      } else if (e === 'land') {
        sfx.land();
      } else if (e === 'fling') {
        sfx.float();
        this.hintOnce('fling', 'No gravity! You float until you bump into something.', 2200);
      }
    }
  }

  updateBoss(dt) {
    this.bossHurtSlime = false;
    if (!this.boss) {
      return;
    }
    const end = this.slime.heldEnd;
    if (end && !this.heldBomb) {
      this.heldBomb = this.boss.grabBomb(end);
    }
    if (this.heldBomb && this.heldBomb.exploded) {
      this.heldBomb = null;
    }
    this.bossHurtSlime = this.boss.update(dt, this.slime);
    // A bomb that blew up while you were holding it gets you too.
    for (const e of this.boss.takeEvents()) {
      const sound = {
        throw: sfx.robotThrow,
        explode: sfx.explode,
        hit: sfx.robotHurt,
        defeated: sfx.robotHurt,
        blocked: sfx.clang,
        stomp: sfx.stomp,
        jump: sfx.jump,
        shieldUp: sfx.shield,
        throwBomb: sfx.throwBomb,
        grabBomb: sfx.grab,
      }[e];
      if (sound) {
        sound();
      }
      if (e === 'explode') {
        this.cameras.main.shake(150, 0.006);
      } else if (e === 'stomp') {
        this.cameras.main.shake(300, 0.012);
      } else if (e === 'hit') {
        this.showBanner(
          this.boss.phase === 2 ? 'Ouch! Now it stomps!' : 'Watch out for the shield!',
          2000
        );
      } else if (e === 'blocked') {
        this.showBanner('Blocked by the shield!', 1200);
      } else if (e === 'defeated') {
        this.time.delayedCall(1200, () => this.win());
        this.status = 'won-wait';
      }
    }
  }

  checkPickups() {
    for (const i of touchedItems(this.slime, this.tokens, ITEM_RADIUS)) {
      this.collect(this.tokens[i]);
      sfx.token();
    }
    for (const i of touchedItems(this.slime, this.cores, ITEM_RADIUS)) {
      this.collect(this.cores[i]);
      sfx.core();
      this.checkAllCores();
    }
    this.island.touchedChests(this.slime).forEach(chest => {
      const sprite = this.chestSprites[this.island.chests.indexOf(chest)];
      this.tweens.killTweensOf(sprite);
      this.tweens.add({
        targets: sprite,
        y: sprite.y - 50,
        alpha: 0,
        scale: 1.8,
        duration: 600,
        onComplete: () => sprite.destroy(),
      });
      sfx.chest();
      this.showBanner('Treasure! +10 tokens!', 1600);
      this.updateHud();
    });
    for (const cp of this.checkpoints) {
      if (!cp.active && touchedItems(this.slime, [cp], TILE / 2).length) {
        for (const other of this.checkpoints) {
          other.active = false;
          other.sprite.setTexture('flag-off');
        }
        cp.active = true;
        cp.sprite.setTexture('flag-on');
        this.checkpoint = cp;
        sfx.checkpoint();
        this.showBanner('Checkpoint!', 1200);
      }
    }
  }

  /** The power core from Boxer Bot's crate. */
  collectCrateCore() {
    const core = this.crateCore;
    const crate = this.boxer.crate;
    sfx.chomp();
    if (!core || core.taken) {
      return;
    }
    core.x = crate.x;
    core.y = crate.y;
    core.sprite.setPosition(crate.x, crate.y);
    delete core.inBox;
    this.collect(core);
    sfx.core();
    this.checkAllCores();
  }

  checkAllCores() {
    if (this.cores.every(c => c.taken)) {
      this.door.setTexture('door-open');
      this.showBanner('The door is open!', 2000);
    }
  }

  collect(item) {
    item.taken = true;
    item.sprite.setVisible(true);
    this.tweens.killTweensOf(item.sprite);
    this.tweens.add({
      targets: item.sprite,
      y: item.sprite.y - 40,
      alpha: 0,
      scale: 1.6,
      duration: 350,
      onComplete: () => item.sprite.destroy(),
    });
    this.updateHud();
  }

  checkExit(dt) {
    this.lockedMessageTimer -= dt;
    if (!this.level.exit || !touchingExit(this.slime, this.level.exit)) {
      return;
    }
    if (!this.pieces.doorOpen) {
      if (this.lockedMessageTimer <= 0) {
        sfx.locked();
        const halves = this.pieces.count === 2 && this.pieces.sizes.every(s => s < REGULAR);
        this.showBanner(
          halves ? 'Bring your two halves together first!' : 'Bring your pieces together first!',
          1800
        );
        this.lockedMessageTimer = 2.5;
      }
      return;
    }
    const missing = this.cores.filter(c => !c.taken).length;
    if (missing > 0) {
      if (this.lockedMessageTimer <= 0) {
        sfx.locked();
        const name = `${this.coreName}${missing > 1 ? 's' : ''}`;
        this.showBanner(`Locked! Find ${missing} more ${name}.`, 1800);
        this.lockedMessageTimer = 2.5;
      }
      return;
    }
    this.win();
  }

  // ------------------------------------------------------------ dying/winning

  /**
   * Something hurt the slime. Without Split that's the end of it. With Split,
   * the piece you're moving splits in two (see sizes.js), a half that's hurt
   * is gone, and only the last half-size slime really dies.
   */
  hurtSlime() {
    if (!this.hasSplit || this.pieces.lastHalf) {
      this.die();
      return;
    }
    if (this.safeTime > 0) {
      return;
    }
    this.activePointer = null;
    this.pumping = false;
    this.cameras.main.shake(150, 0.008);
    this.hurtPiece(this.pieces.active);
  }

  /**
   * Slime Armor blocked a hit of this `kind`: it breaks off, and you blink for
   * a moment. In water (or quicksand) you pop back out at your last safe spot.
   */
  breakArmor(kind) {
    const what = this.armor.hit(kind);
    this.armor.takeEvents();
    sfx.armorBreak();
    this.cameras.main.shake(150, 0.008);
    const c = this.slime.center;
    const shards = this.add.particles(c.x, c.y, 'drop', {
      speed: { min: 120, max: 320 },
      angle: { min: 0, max: 360 },
      gravityY: 600,
      lifespan: 700,
      scale: { start: 0.8, end: 0.2 },
      alpha: { start: 0.9, end: 0 },
      tint: 0x9adcff,
      emitting: false,
    });
    shards.setDepth(11);
    shards.explode(18);
    this.time.delayedCall(800, () => shards.destroy());
    if (this.armorHud) {
      this.armorHud.setVisible(false);
    }
    if (what === 'popBack') {
      if (this.jet.active) {
        this.jet.end(this.level, null);
        this.endJet(false);
      }
      this.activePointer = null;
      this.pumping = false;
      const [spot] = this.pieces.active.trail.splitSpots(this.checkpoint || this.level.start);
      this.slime.spawn(spot);
    }
    if (this.kingClaw && this.kingClaw.sendBack) {
      // After a chomp, King Claw still spits you back out at the start.
      this.kingClaw.sendBack = false;
      this.slime.spawn(this.level.start);
    }
    this.showBanner('CLANG! Your Slime Armor saved you! 🛡️', 1800);
  }

  /** One piece of slime got hurt: it splits in two, or (if it's a half) it's gone. */
  hurtPiece(piece) {
    const was = piece.size;
    const { outcome } = this.pieces.hurt(piece, this.checkpoint || this.level.start);
    if (outcome === 'dead') {
      this.die();
      return;
    }
    this.safeTime = SAFE_TIME;
    if (outcome === 'split') {
      sfx.split();
      if (was > REGULAR) {
        this.hintOnce('unsplit', 'Ouch! You split into two regular slimes.', 2200);
      } else {
        this.hintOnce('split', 'SPLIT! Bring your two halves back together.', 2200);
      }
    } else {
      sfx.death();
      this.showBanner('One half is gone! Be careful now.', 2000);
    }
    this.syncSlimeViews();
  }

  /** Split bookkeeping every frame: the other pieces, merging and safe spots. */
  updateSplit(dt, safe) {
    this.safeTime = Math.max(0, this.safeTime - dt);
    const pieces = this.pieces;
    // (Slime Armor also needs to know where you were safe, to pop you back out of water.)
    if (this.hasSplit || this.hasArmor) {
      pieces.record(dt, p => (p === pieces.active ? safe : !this.pieceHurt(p.slime)));
    }
    for (const piece of pieces.others) {
      piece.slime.reach = this.baseReach * reachScale(piece.size);
      piece.slime.update(dt, this.level);
    }
    // A copy of you left behind just sits there, but if something gets it
    // (like the firewall) it goes poof.
    const chaser = this.chaser;
    if (pieces.copies.length && pieces.loseCopies(c => this.pieceHurt(c.slime, true))) {
      sfx.poof();
      const poof = {
        wall: 'Poof! The firewall deleted the old you.',
        bear: 'Squish! The teddy bear squashed the old you.',
        collapse: 'Crash! The falling ceiling squashed the old you.',
      };
      this.showBanner((chaser && poof[chaser.kind]) || 'Poof! The old you is gone.', 1800);
      this.syncSlimeViews();
    }
    if (this.safeTime > 0) {
      return;
    }
    // A piece you weren't moving got hurt.
    const hurt = pieces.others.find(p => this.pieceHurt(p.slime));
    if (hurt) {
      this.hurtPiece(hurt);
      return;
    }
    const settled = p => !p.slime.isFalling && !p.slime.frozen;
    const merged = pieces.mergeTouching(settled);
    if (merged) {
      sfx.merge();
      this.showBanner(
        pieces.count > 1 ? 'Merged!' : merged.size > REGULAR ? 'Double size!' : 'Back together!',
        1400
      );
      this.syncSlimeViews();
    }
  }

  /**
   * Is something hurting a piece you're not moving? (Just the basics: lava
   * and water, lasers, chasers, falling out of the world, and the computer
   * world's zapping circuits and viruses.) `still` is for a copy of you that
   * never moves.
   */
  pieceHurt(slime, still = false) {
    return (
      findHazard(this.level, slime, this.lasers, this.time_, this.chaser) ||
      this.computer.hurts(slime, still)
    );
  }

  /** Back to one regular-size slime (the one you were moving). */
  endSplit() {
    this.pieces.reset(this.slime);
    this.safeTime = 0;
    this.syncSlimeViews();
  }

  /** Give every piece of slime (and every copy of you) a view, and drop views nobody needs. */
  syncSlimeViews() {
    const wanted = new Set([...this.pieces.list, ...this.pieces.copies].map(p => p.slime));
    for (const slime of wanted) {
      if (!this.slimeViews.has(slime)) {
        this.slimeViews.set(slime, new SlimeView(this));
      }
    }
    for (const [slime, view] of this.slimeViews) {
      if (!wanted.has(slime)) {
        view.destroy();
        this.slimeViews.delete(slime);
      }
    }
  }

  /** The view that draws `slime`. */
  viewOf(slime) {
    if (!this.slimeViews.has(slime)) {
      this.syncSlimeViews();
    }
    return this.slimeViews.get(slime);
  }

  updateBigMachine(dt) {
    const boss = this.bigMachine;
    if (!boss) {
      return;
    }
    if (boss.update(dt, this.slime)) {
      this.bossHurtSlime = true;
    }
    for (const e of boss.takeEvents()) {
      if (e === 'crate') {
        sfx.cannonIn();
      } else if (e === 'reverse' || e === 'forward') {
        sfx.clawDrop();
      } else if (e === 'gulp') {
        sfx.gulp();
        sfx.explode();
        this.cameras.main.shake(300, 0.01);
        this.showBanner('GULP! Its mouth is shut. Quick, press the big button on top!', 2400);
      } else if (e === 'reopen') {
        sfx.locked();
        this.showBanner('Too slow! Its mouth opened again.', 1600);
      } else if (e === 'stomp') {
        sfx.stomp();
        this.cameras.main.shake(120, 0.005);
      } else if (e === 'explode') {
        sfx.explode();
        this.cameras.main.shake(150, 0.006);
      } else if (e === 'fire') {
        sfx.fireball();
      } else if (e === 'slip') {
        sfx.boing();
      } else if (e === 'hit') {
        sfx.button();
        sfx.roar();
        this.cameras.main.shake(500, 0.015);
        this.showBanner(
          boss.phase === 2 ? 'ROAR! Now it shoots fireballs!' : 'ROAR! Another crusher, and ice!',
          2400
        );
      } else if (e === 'defeated') {
        sfx.button();
        sfx.robotHurt();
        this.status = 'won-wait';
        this.time.delayedCall(1400, () => this.win());
      }
    }
    if (boss.sendBack) {
      // It sends you right back to the beginning.
      boss.sendBack = false;
      this.endSplit();
      this.slime.spawn(this.level.start);
      this.cameras.main.centerOn(this.level.start.x, this.level.start.y);
    }
  }

  updateKingClaw(dt) {
    const boss = this.kingClaw;
    if (!boss) {
      return;
    }
    if (boss.update(dt, this.slime)) {
      this.bossHurtSlime = true;
    }
    for (const e of boss.takeEvents()) {
      if (e === 'chase') {
        sfx.liftMove();
      } else if (e === 'warn') {
        sfx.clawWarn();
      } else if (e === 'grab') {
        // The finger that was dragging doesn't count any more.
        this.activePointer = null;
        sfx.clawGrab();
        this.hintOnce('kcgrab', 'Uh oh! King Claw grabbed you!', 1600);
      } else if (e === 'miss') {
        sfx.thud();
        this.cameras.main.shake(150, 0.006);
        this.hintOnce('kcmiss', 'It missed! Quick, eat the claw with your tongue!', 2200);
      } else if (e === 'eatHand') {
        sfx.chomp();
      } else if (e === 'chomp') {
        sfx.chomp();
      } else if (e === 'wobble') {
        sfx.rumble();
        this.showBanner('No more hands! His head is falling...', 1800);
      } else if (e === 'thud') {
        sfx.stomp();
        this.cameras.main.shake(300, 0.012);
        this.showBanner('Shoot a slime blob into his mouth!', 2200);
      } else if (e === 'tooSlow') {
        sfx.locked();
        this.showBanner('Too slow! His hands came back.', 1600);
      } else if (e === 'hands') {
        sfx.clawDrop();
      } else if (e === 'bomb') {
        sfx.robotThrow();
      } else if (e === 'explode') {
        sfx.explode();
        this.cameras.main.shake(150, 0.006);
      } else if (e === 'ice') {
        sfx.ice();
      } else if (e === 'hit') {
        sfx.robotHurt();
        sfx.roar();
        this.cameras.main.shake(400, 0.012);
        this.showBanner(
          boss.phase === 2
            ? 'GULP! Now he has 3 hands, and drops bombs!'
            : 'GULP! 4 hands, and the walls turned to ice!',
          2400
        );
      } else if (e === 'defeated') {
        sfx.robotHurt();
        this.status = 'won-wait';
        this.time.delayedCall(1400, () => this.win());
      }
    }
  }

  updateBoxer(dt) {
    const boss = this.boxer;
    if (!boss) {
      return;
    }
    if (boss.update(dt, this.slime)) {
      this.bossHurtSlime = true;
    }
    for (const e of boss.takeEvents()) {
      if (e === 'wake') {
        sfx.boxerWake();
        this.cameras.main.shake(300, 0.01);
        this.showBanner("It's BOXER BOT! Trick him into punching a metal box!", 2600);
      } else if (e === 'windup' || e === 'squeezeWarn') {
        sfx.servo();
      } else if (e === 'punch') {
        sfx.whoosh();
      } else if (e === 'whack') {
        sfx.punch();
        this.cameras.main.shake(150, 0.008);
      } else if (e === 'clang') {
        sfx.clang();
      } else if (e === 'boxBreak') {
        sfx.punch();
        sfx.crumble();
        this.cameras.main.shake(200, 0.01);
        this.robotBurst(boss.fist.x, boss.fist.y);
      } else if (e === 'stunned') {
        sfx.dizzy();
        this.showBanner("He punched a box! Quick, lick him while he's dizzy!", 2000);
      } else if (e === 'noStun') {
        this.hintOnce(
          'glowpunch',
          "Glowing fists don't make him dizzy. Wait for the glow to wear off!",
          2400
        );
      } else if (e === 'recover') {
        sfx.locked();
        this.showBanner('Too slow! He shook it off.', 1400);
      } else if (e === 'boxBack') {
        sfx.clawDrop();
      } else if (e === 'squeeze') {
        // The finger that was dragging doesn't count any more.
        this.activePointer = null;
        sfx.clawGrab();
        this.hintOnce('squeeze', "SQUEEZE! Don't get too close to him!", 1800);
      } else if (e === 'launch') {
        sfx.wheee();
      } else if (e === 'glowOn') {
        sfx.shield();
        this.showBanner('His fists are glowing! Glowing punches never make him dizzy.', 2400);
      } else if (e === 'glowOff') {
        sfx.power();
        this.showBanner('The glow wore off! Trick him again!', 1800);
      } else if (e === 'hit') {
        sfx.robotHurt();
        sfx.punch();
        this.cameras.main.shake(400, 0.012);
        this.showBanner(
          boss.phase === 2
            ? 'OUCH! Now he squeezes you if you get too close!'
            : 'OUCH! Watch out: his fists start to glow!',
          2400
        );
      } else if (e === 'defeated') {
        sfx.robotHurt();
        sfx.explode();
        this.cameras.main.shake(500, 0.015);
        this.robotBurst(boss.x, boss.y);
        this.showBanner('You beat Boxer Bot! Eat the crate he left behind!', 2600);
      }
    }
  }

  playRobotsSounds() {
    // Faraway torches are too far away to hear.
    const cam = this.cameras.main;
    const near = e => Math.abs(e.x - cam.midPoint.x) < GAME_WIDTH;
    for (const e of this.robots.takeEvents()) {
      if (e.type === 'armWindup') {
        sfx.servo();
        this.hintOnce('arm', 'Whirr! A robot arm is about to grab. Move away!', 1800);
      } else if (e.type === 'armGrab' || e.type === 'boing' || e.type === 'tubeIn') {
        // The finger that was dragging doesn't count any more.
        this.activePointer = null;
        if (e.type === 'armGrab') {
          sfx.clawGrab();
          this.hintOnce('armgrab', 'The robot arm grabbed you!', 1600);
        } else if (e.type === 'boing') {
          sfx.springBoing();
          this.cameras.main.shake(120, 0.005);
        } else {
          sfx.tube();
        }
      } else if (e.type === 'armToss') {
        sfx.wheee();
      } else if (e.type === 'armMiss') {
        sfx.whoosh();
      } else if (e.type === 'sparkWarn' && near(e)) {
        sfx.sparkWarn();
        this.hintOnce('torch', 'The welding torch is glowing: sparks are coming!', 2000);
      } else if (e.type === 'sparks' && near(e)) {
        sfx.sparks();
      } else if (e.type === 'alarm') {
        sfx.siren();
        this.cameras.main.flash(300, 255, 40, 40);
        this.showBanner('ALARM! The doors are shut for a while.', 2000);
      } else if (e.type === 'doorSlam') {
        sfx.slam();
      } else if (e.type === 'alarmOff') {
        sfx.doorOpen();
        this.showBanner('The alarm stopped. The doors are open!', 1600);
      } else if (e.type === 'sniperAim') {
        sfx.sniperCharge();
        this.hintOnce('sniper', 'A red dot! Keep moving so the sniper robot misses!', 2200);
      } else if (e.type === 'sniperFire') {
        sfx.sniperZap();
      } else if (e.type === 'tubeOut') {
        sfx.tubeOut();
      } else if (e.type === 'smashed') {
        sfx.smash();
      }
    }
  }

  /** Sounds and hints for the toy box. `hurt` is what (if anything) in it hurt you. */
  playToysSounds(hurt) {
    const cam = this.cameras.main;
    const near = e => Math.abs(e.x - cam.midPoint.x) < GAME_WIDTH * 0.7;
    if (hurt === 'windup') {
      this.hintOnce('windup', 'Ouch! Wind-up toys hurt. Hop over them!', 2000);
    } else if (hurt === 'blocks') {
      this.hintOnce('blocks', 'Bonk! Stay out of the way of falling blocks.', 2000);
    } else if (hurt === 'train') {
      this.hintOnce('train', "Toot toot! Don't stand in front of the train. Ride on top!", 2200);
    }
    for (const e of this.toys.takeEvents()) {
      if (e.type === 'jackPop') {
        // The finger that was dragging doesn't count any more.
        this.activePointer = null;
        sfx.jackPop();
        this.cameras.main.shake(120, 0.005);
        this.hintOnce('jack', 'POP! goes the jack-in-the-box!', 1600);
      } else if (e.type === 'topBump' || e.type === 'ballBump') {
        this.activePointer = null;
        if (e.type === 'topBump') {
          sfx.topBump();
          this.hintOnce('top', 'Whee! The spinning top flung you off. (It never hurts.)', 2000);
        } else {
          sfx.ballBump();
          this.hintOnce('ball', 'BONK! Bouncy balls knock you away. (They never hurt.)', 2000);
        }
      } else if (e.type === 'ballBounce' && near(e)) {
        sfx.ballBounce();
      } else if (e.type === 'windupStop' && near(e)) {
        sfx.windDown();
      } else if (e.type === 'windupGo' && near(e)) {
        sfx.windup();
      } else if (e.type === 'topple') {
        sfx.wobble();
        this.hintOnce('topple', 'TIMBER! The tower is falling over!', 1600);
      } else if (e.type === 'crash') {
        sfx.blockCrash();
        this.cameras.main.shake(200, 0.008);
      } else if (e.type === 'trainGo' && near(e)) {
        sfx.trainWhistle();
      }
    }
    // THUMP... THUMP... the giant teddy bear's footsteps, once it's close.
    if (this.chaser && this.chaser.kind === 'bear') {
      const pos = chaserPosition(this.chaser, this.level, this.time_);
      const step = Math.floor(pos.step);
      const close = cam.midPoint.x - pos.x < GAME_WIDTH;
      if (this.time_ > (this.chaser.delay || 0) && step !== this.bearStep && close) {
        sfx.bearStep();
        this.cameras.main.shake(120, 0.004);
      }
      this.bearStep = step;
    }
  }

  /** Sounds and hints for the forest. `hurt` is what (if anything) in it hurt you. */
  playForestSounds(hurt) {
    const cam = this.cameras.main;
    const near = e => Math.abs(e.x - cam.midPoint.x) < GAME_WIDTH * 0.7;
    if (hurt === 'acorn') {
      this.hintOnce('acorn', 'Bonk! When a squirrel holds up an acorn, move out of the way!', 2200);
    } else if (hurt === 'bees') {
      this.hintOnce('bees', 'Ouch! Get far away from the bees, or hide in a hollow log!', 2200);
    } else if (hurt === 'log') {
      this.hintOnce('log', 'Rolling logs hurt! Wait for one to stop, then hop over it.', 2200);
    }
    for (const e of this.forest.takeEvents()) {
      if (e.type === 'peck' && near(e)) {
        sfx.peck();
        this.hintOnce(
          'peck',
          'Knock knock! The woodpecker is pecking holes you can stick to.',
          2200
        );
      } else if (e.type === 'hole' && near(e)) {
        sfx.holePop();
      } else if (e.type === 'buzz') {
        sfx.buzz();
        this.hintOnce('buzz', 'Bzzz! You woke up the bees. Run!', 1800);
      } else if (e.type === 'swarm') {
        sfx.swarm();
      } else if (e.type === 'beesHome' && near(e)) {
        sfx.beesHome();
      } else if (e.type === 'chitter' && near(e)) {
        sfx.chitter();
      } else if (e.type === 'drop' && near(e)) {
        sfx.acornDrop();
      } else if ((e.type === 'thud' || e.type === 'bonk') && near(e)) {
        sfx.acornThud();
      } else if (e.type === 'rustle') {
        sfx.leaves();
      } else if (e.type === 'splash') {
        sfx.splash();
        this.hintOnce(
          'splash',
          'Splash! That soggy leaf pile was hiding water. Look for the sparkles!',
          2600
        );
      } else if (e.type === 'logGo' && near(e)) {
        sfx.logRoll();
      } else if (e.type === 'logStop' && near(e)) {
        sfx.logThunk();
      }
    }
  }

  /** Sounds and hints for the kitchen. `hurt` is what (if anything) in it hurt you. */
  playKitchenSounds(hurt) {
    const cam = this.cameras.main;
    const near = e => Math.abs(e.x - cam.midPoint.x) < GAME_WIDTH * 0.7;
    const hints = {
      burner: 'Ouch, HOT! Wait for the burner to stop glowing before you cross.',
      blender: "Whoa! Don't get too close to a whirling blender. Cross while it rests!",
      pin: 'SQUISH! Rolling pins flatten you. Wait for one to stop, or hide up high.',
      water: 'Splash! Cross the sink when the faucet is off and the water has drained.',
    };
    if (hints[hurt]) {
      this.hintOnce(hurt, hints[hurt], 2400);
    }
    for (const e of this.kitchen.takeEvents()) {
      if (e.type === 'burnerWarn' && near(e)) {
        sfx.burnerClick();
        this.hintOnce('burnerWarn', 'The burner is glowing: it gets HOT in a second!', 2000);
      } else if (e.type === 'burnerOn' && near(e)) {
        sfx.burnerWhoosh();
      } else if (e.type === 'blenderWarn' && near(e)) {
        sfx.rattle2();
        this.hintOnce('blenderWarn', "Rattle rattle... the blender's about to whirl!", 2000);
      } else if (e.type === 'whirl' && near(e)) {
        sfx.whirl();
      } else if (e.type === 'pinGo' && near(e)) {
        sfx.pinRoll();
      } else if (e.type === 'pinStop' && near(e)) {
        sfx.pinBonk();
      } else if (e.type === 'drip' && near(e)) {
        sfx.drip2();
        this.hintOnce('drip', 'Drip, drip... the faucet is about to pour!', 2000);
      } else if (e.type === 'pour' && near(e)) {
        sfx.pour();
      } else if (e.type === 'pop') {
        // The finger that was dragging doesn't count any more.
        this.activePointer = null;
        sfx.toasterPop();
        this.cameras.main.shake(120, 0.005);
        this.hintOnce('toaster', 'POP! goes the toaster... and here comes the toast!', 1800);
      } else if (e.type === 'toast') {
        sfx.toastLand();
        this.hintOnce('toast', 'The toast landed. You can stick to it!', 1800);
      } else if (e.type === 'fridgeWarn' && near(e)) {
        sfx.fridgeHum();
      } else if (e.type === 'fridgeShut' && near(e)) {
        sfx.fridgeShut();
        this.hintOnce('fridge', 'The fridge door swung shut! Wait for it to open again.', 2000);
      } else if (e.type === 'fridgeOpen' && near(e)) {
        sfx.fridgeOpen();
      }
    }
  }

  /** Sounds and hints for the pyramid. `hurt` is what (if anything) in it hurt you. */
  playPyramidSounds(hurt) {
    const cam = this.cameras.main;
    const near = e => Math.abs(e.x - cam.midPoint.x) < GAME_WIDTH * 0.7;
    const hints = {
      boulder: 'BONK! Boulders hurt. Wait for one to roll past (listen for the rumble).',
      dart: 'Ouch! When a hole in the wall clicks and glows red, a dart is coming!',
      sand: 'The sand pushed you down! Wait for it to stop pouring before you cross.',
    };
    if (hints[hurt]) {
      this.hintOnce(hurt, hints[hurt], 2400);
    }
    for (const e of this.pyramid.takeEvents()) {
      if (e.type === 'mummyGrab') {
        // The finger that was dragging doesn't count any more.
        this.activePointer = null;
        sfx.mummyMoan();
        this.hintOnce('mummy', 'A mummy got you! Hold on tight...', 1600);
      } else if (e.type === 'mummyThrow') {
        sfx.mummyThrow();
        this.cameras.main.shake(100, 0.004);
        this.hintOnce(
          'mummyThrow',
          "WHEEE! Mummies throw you, but it doesn't hurt. Sneak past while it's dizzy!",
          2400
        );
      } else if (e.type === 'scarabFlee' && near(e)) {
        sfx.scarabSkitter();
      } else if (e.type === 'boulderWarn' && near(e)) {
        sfx.boulderRumble();
        this.hintOnce('boulderWarn', 'Rumble rumble... a boulder is about to roll!', 2000);
      } else if (e.type === 'boulderRoll' && near(e)) {
        sfx.boulderRoll();
      } else if (e.type === 'boulderSmash' && near(e)) {
        sfx.boulderSmash();
        this.cameras.main.shake(100, 0.004);
      } else if (e.type === 'dartWarn' && near(e)) {
        sfx.dartClick();
        this.hintOnce('dartWarn', 'Click! That hole in the wall is about to shoot a dart!', 2000);
      } else if (e.type === 'dartShoot' && near(e)) {
        sfx.dartWhoosh();
      } else if (e.type === 'sandWarn' && near(e)) {
        sfx.sandTrickle();
        this.hintOnce('sandWarn', 'Sand is trickling down... it is about to pour!', 2000);
      } else if (e.type === 'sandOn' && near(e)) {
        sfx.sandPour();
      } else if (e.type === 'button' || e.type === 'lever') {
        sfx.stoneClick();
      } else if (e.type === 'doorOpening') {
        sfx.doorGrind();
        this.cameras.main.shake(DOOR_SHAKE, 0.004);
        this.hintOnce('door', 'A secret door is sliding open!', 1800);
      } else if (e.type === 'doorOpen') {
        sfx.stoneThud();
      }
    }
    // The pyramid rumbles as it falls down.
    if (this.chaser && this.chaser.kind === 'collapse' && this.time_ > (this.chaser.delay || 0)) {
      this.hintOnce('collapse', 'RUMBLE! The pyramid is falling down! Get to the bottom!', 2400);
      const beat = Math.floor(this.time_ / 1.6);
      if (beat !== this.collapseBeat) {
        sfx.boulderRumble();
        this.cameras.main.shake(300, 0.003);
      }
      this.collapseBeat = beat;
    }
  }

  /** Sounds and hints for Dinosaur Valley. `hurt` is 'stomp' if a dinosaur stepped on you. */
  playDinoSounds(hurt) {
    const cam = this.cameras.main;
    const near = e => Math.abs(e.x - cam.midPoint.x) < GAME_WIDTH * 0.7;
    if (hurt === 'stomp') {
      this.hintOnce(
        'stomp',
        'STOMP! Big dinosaur feet hurt. Climb up out of the way and let it walk by!',
        2400
      );
    }
    for (const e of this.dino.takeEvents()) {
      if (e.type === 'tar') {
        sfx.tarGloop();
        this.hintOnce('tar', "Gloop! Stuck in the tar for a moment... (it doesn't hurt)", 2000);
      } else if (e.type === 'tarFree') {
        sfx.tarFree();
        this.hintOnce('tarFree', "Still in the tar, you can't stretch very far.", 2000);
      } else if (e.type === 'geyserWarn' && near(e)) {
        sfx.geyserBubble();
        this.hintOnce('geyserWarn', 'Bubble bubble... that geyser is about to blow!', 2000);
      } else if (e.type === 'geyserBlast' && near(e)) {
        sfx.geyserWhoosh();
      } else if (e.type === 'geyserLaunch') {
        this.hintOnce(
          'geyserLaunch',
          "WHOOSH! The hot water doesn't hurt: it gives you a lift!",
          2200
        );
      } else if (e.type === 'fernBend') {
        // The finger that was dragging doesn't count any more.
        this.activePointer = null;
        sfx.fernCreak();
      } else if (e.type === 'fernFling') {
        sfx.fernBoing();
        this.hintOnce('fern', 'BOING! Giant ferns bend down and fling you.', 2000);
      } else if (e.type === 'stomp') {
        // THOOM! The ground shakes (more when the dinosaur is close).
        const d = Math.hypot(e.x - this.slime.center.x, e.y - this.slime.center.y);
        const k = Math.max(0, 1 - d / (GAME_WIDTH * 0.75));
        if (k > 0) {
          sfx.dinoStep(k);
          cam.shake(160, 0.002 + 0.006 * k);
        }
      }
    }
    const necks = this.sky.islands.filter(i => i.longNeck);
    if (necks.length && !this.slime.isFalling && !this.slime.frozen) {
      const riding = necks.some(i => this.sky.ridersOf(this.slime, i).some(Boolean));
      if (riding) {
        this.hintOnce('longNeck', 'Wheee! Long-neck dinosaurs are friendly. Enjoy the ride!', 2200);
      }
    }
  }

  updateBombird(dt) {
    const boss = this.bombird;
    if (!boss) {
      return;
    }
    if (boss.update(dt, this.slime)) {
      this.bossHurtSlime = true;
    }
    for (const e of boss.takeEvents()) {
      if (e === 'wake') {
        sfx.bombirdSquawk();
        this.cameras.main.shake(300, 0.01);
        this.showBanner(
          "It's THE FRIED BOMBIRD! Climb the shelves and jump into its frying pan!",
          2800
        );
      } else if (e === 'squawk') {
        sfx.bombirdSquawk();
        this.hintOnce('egg', 'SQUAWK! An egg is coming: watch for its shadow!', 2000);
      } else if (e === 'drop') {
        sfx.eggFall();
      } else if (e === 'boom') {
        sfx.explode();
        this.cameras.main.shake(150, 0.006);
      } else if (e === 'pop') {
        sfx.pop();
      } else if (e === 'splat') {
        sfx.splorch();
        sfx.sizzle();
        this.hintOnce('fried', "A fried egg! Don't touch it. It's gone in 15 seconds.", 2200);
      } else if (e === 'sizzle') {
        sfx.sizzle();
        this.hintOnce('hotpan', 'HOT! Wait for the pan to cool down (no more glow).', 2200);
      } else if (e === 'panWarm') {
        sfx.burnerClick();
        this.hintOnce('panwarm', 'The frying pan is glowing: it gets HOT in a moment!', 2200);
      } else if (e === 'panHot') {
        sfx.burnerWhoosh();
      } else if (e === 'panCool') {
        sfx.power();
      } else if (e === 'hit') {
        // The finger that was dragging doesn't count any more.
        this.activePointer = null;
        sfx.bombirdSquawk();
        sfx.wheee();
      } else if (e === 'crush') {
        sfx.panBong();
        sfx.robotHurt();
        this.cameras.main.shake(400, 0.012);
        if (boss.hp === 2) {
          this.showBanner('BONK! Uh oh, now it has a helmet... and its pan gets HOT!', 2600);
        } else if (boss.hp === 1) {
          this.showBanner('BONK! Now it has armor too... and drops FRIED EGGS!', 2600);
        }
      } else if (e === 'rise') {
        sfx.whoosh();
      } else if (e === 'defeated') {
        sfx.explode();
        this.cameras.main.shake(500, 0.015);
        this.dropBombirdPrize();
        this.showBanner('You beat the Fried Bombird! Grab the golden egg it laid!', 2800);
      }
    }
  }

  updateDragon(dt) {
    const boss = this.dragon;
    if (!boss) {
      return;
    }
    const hurt = boss.update(dt, this.slime);
    if (hurt) {
      this.bossHurtSlime = hurt;
    }
    for (const e of boss.takeEvents()) {
      if (e === 'wake') {
        sfx.dragonRoar();
        this.cameras.main.shake(400, 0.01);
        this.showBanner(
          "It's THE DRAGON! Use a catapult to land on him, then WHACK his belly!",
          2800
        );
      } else if (e === 'inhale') {
        sfx.dragonInhale();
        this.hintOnce(
          'inhale',
          "He's taking a deep breath... FIRE is coming! Get out from under him!",
          2200
        );
      } else if (e === 'fire') {
        sfx.dragonFire();
      } else if (e === 'roar') {
        sfx.dragonRoar();
        this.cameras.main.shake(250, 0.006);
        this.hintOnce('roar', 'ROAR! He wants to EAT you: move away from the red target!', 2200);
      } else if (e === 'swoop') {
        sfx.whoosh();
      } else if (e === 'chomp') {
        sfx.dragonChomp();
      } else if (e === 'hit') {
        // The finger that was dragging doesn't count any more.
        this.activePointer = null;
        sfx.robotHurt();
        sfx.dragonRoar();
        this.cameras.main.shake(400, 0.012);
        if (boss.hp === 2) {
          this.showBanner('WHACK! He shook you off... now he SWOOPS down to eat you, too!', 2600);
        } else if (boss.hp === 1) {
          this.showBanner(
            'WHACK! Now he has a chest plate! Eat it with your tongue 👅, then whack his belly!',
            3000
          );
        }
      } else if (e === 'recover') {
        sfx.whoosh();
      } else if (e === 'plateEaten') {
        sfx.powerUp();
      } else if (e === 'defeated') {
        sfx.explode();
        this.cameras.main.shake(500, 0.015);
        this.dropDragonPrize();
        this.showBanner('You beat the Dragon! Grab the crown jewel he dropped!', 2800);
      } else if (e === 'crash') {
        sfx.stoneThud();
        this.cameras.main.shake(300, 0.01);
      }
    }
  }

  /** The Dragon drops the last crown jewel of his level: it can be picked up now. */
  dropDragonPrize() {
    const core = this.crateCore;
    const prize = this.dragon.prize;
    if (!core || core.taken || !prize) {
      return;
    }
    core.x = prize.x;
    core.y = prize.y;
    core.sprite.setPosition(prize.x, prize.y).setVisible(true);
    delete core.inBox;
    this.tweens.add({
      targets: core.sprite,
      y: prize.y - 6,
      yoyo: true,
      repeat: -1,
      duration: 800,
    });
  }

  /** Sounds and hints for the Castle. `hurt` says what hurt you, if anything did. */
  playCastleSounds(hurt) {
    const cam = this.cameras.main;
    const near = e => Math.abs(e.x - cam.midPoint.x) < GAME_WIDTH * 0.7;
    if (hurt === 'drawbridge') {
      this.hintOnce('bridgeHurt', 'OUCH! Get off a drawbridge when its chains rattle!', 2200);
    } else if (hurt === 'portcullis') {
      this.hintOnce(
        'gateHurt',
        'CLANG! Go through a gate while it is up, not when it rattles!',
        2200
      );
    } else if (hurt === 'axe') {
      this.hintOnce('axeHurt', 'Wait for the axe to swing away, then hurry under it!', 2200);
    } else if (hurt === 'boulder') {
      this.hintOnce('boulderHurt', 'BONK! When a catapult cranks back, a boulder is coming!', 2200);
    }
    for (const e of this.castle.takeEvents()) {
      if (e.type === 'load') {
        // The finger that was dragging doesn't count any more.
        this.activePointer = null;
        sfx.catapultCreak();
      } else if (e.type === 'fling') {
        sfx.catapultThwack();
        this.hintOnce('catapult', 'WHOOSH! Catapults fling you across the room.', 2000);
      } else if (e.type === 'throw' && near(e)) {
        sfx.catapultThwack();
      } else if (e.type === 'crank' && near(e)) {
        sfx.catapultCreak();
        this.hintOnce('crank', 'That catapult is cranking back: a boulder is coming!', 2000);
      } else if (e.type === 'smash' && near(e)) {
        sfx.boulderSmash();
        cam.shake(120, 0.004);
      } else if ((e.type === 'bridgeWarn' || e.type === 'gateWarn') && near(e)) {
        sfx.chainRattle();
        if (e.type === 'bridgeWarn') {
          this.hintOnce('bridgeWarn', 'Rattle rattle! That drawbridge is about to swing UP!', 2000);
        } else {
          this.hintOnce('gateWarn', 'Rattle rattle! That gate is about to SLAM down!', 2000);
        }
      } else if ((e.type === 'bridgeUp' || e.type === 'bridgeDown') && near(e)) {
        sfx.bridgeBoom();
      } else if (e.type === 'gateSlam' && near(e)) {
        sfx.gateClang();
        cam.shake(120, 0.005);
      } else if (e.type === 'gateRise' && near(e)) {
        sfx.chainRattle();
      } else if (e.type === 'lever') {
        sfx.leverClunk();
      } else if (e.type === 'whoosh') {
        const d = Math.hypot(e.x - this.slime.center.x, e.y - this.slime.center.y);
        const k = Math.max(0, 1 - d / (GAME_WIDTH * 0.5));
        if (k > 0) {
          sfx.axeWhoosh(k);
        }
      }
    }
  }

  /** The Fried Bombird lays the last golden egg of its level: it can be picked up now. */
  dropBombirdPrize() {
    const core = this.crateCore;
    const prize = this.bombird.prize;
    if (!core || core.taken || !prize) {
      return;
    }
    core.x = prize.x;
    core.y = prize.y;
    core.sprite.setPosition(prize.x, prize.y).setVisible(true);
    delete core.inBox;
    this.tweens.add({
      targets: core.sprite,
      y: prize.y - 6,
      yoyo: true,
      repeat: -1,
      duration: 800,
    });
  }

  playCandySounds() {
    for (const e of this.candy.takeEvents()) {
      if (e.type === 'caramel') {
        sfx.caramel();
        this.hintOnce('caramel', "Sticky caramel! You're stuck for a moment...", 2000);
      } else if (e.type === 'caramelFree') {
        sfx.unstick();
      } else if (e.type === 'squish') {
        sfx.marshmallow();
      } else if (e.type === 'spring') {
        sfx.spring();
      } else if (e.type === 'ropeGrab') {
        // The finger that touched it doesn't count as letting go.
        this.activePointer = null;
        sfx.rope();
      } else if (e.type === 'ropeDrop') {
        sfx.clawDrop();
      } else if (e.type === 'lick') {
        sfx.lick();
        this.showBanner('Yum! A lollipop! You can stretch farther for a while.', 2000);
      } else if (e.type === 'drip') {
        sfx.drip();
        this.hintOnce('scoop', "Ice cream melts! Don't sit on it too long.", 2000);
      } else if (e.type === 'melt') {
        sfx.melt();
      } else if (e.type === 'rattle') {
        sfx.rattle();
      } else if (e.type === 'shoot') {
        sfx.gumball();
      } else if (e.type === 'pop') {
        sfx.pop();
      } else if (e.type === 'rumble') {
        sfx.rumble();
      } else if (e.type === 'rain') {
        sfx.rain();
      }
    }
    for (const e of this.superStretch.takeEvents()) {
      if (e === 'stick') {
        sfx.splorch();
      } else if (e === 'done') {
        sfx.grab();
      }
    }
  }

  playHauntedSounds() {
    for (const e of this.haunted.takeEvents()) {
      if (e.type === 'creak') {
        sfx.floorCreak();
        this.hintOnce('creak', 'Creeeak! That floorboard is about to fall. Hop off quick!', 2000);
      } else if (e.type === 'boardGone') {
        sfx.boardBreak();
      } else if (e.type === 'haunt') {
        sfx.ghost();
      } else if (e.type === 'shove') {
        sfx.shove();
        this.hintOnce('shove', 'Bump! The haunted furniture shoved you out of the way.', 2000);
      } else if (e.type === 'web') {
        sfx.web();
        this.hintOnce('web', "A spider web! You're stuck for a moment...", 2000);
      } else if (e.type === 'webFree') {
        sfx.unstick();
      } else if (e.type === 'bookcaseSpin') {
        // The finger that touched it doesn't count as letting go.
        this.activePointer = null;
        sfx.bookcase();
      } else if (e.type === 'bookcaseOut') {
        sfx.whoosh();
        this.hintOnce('bookcase', 'A secret passage!', 1600);
      }
    }
  }

  playComputerSounds() {
    for (const e of this.computer.takeEvents()) {
      if (e.type === 'virusChase') {
        sfx.virus();
        this.hintOnce('virus', 'A computer virus! Shoot it with a slime blob to delete it.', 2200);
      } else if (e.type === 'virusDelete') {
        sfx.deleted();
        this.pixelBurst(e.x, e.y, 0x5affb0);
        this.hintOnce('deleted', 'Deleted! That virus is gone for good.', 1800);
      } else if (e.type === 'glitchOff') {
        sfx.glitch();
      } else if (e.type === 'popupOpen') {
        sfx.popup();
      } else if (e.type === 'popupClose') {
        sfx.popClose();
      } else if (e.type === 'circuitWarn') {
        sfx.powerHum();
      } else if (e.type === 'zap') {
        sfx.zap();
      } else if (e.type === 'cableIn' || e.type === 'cursorGrab' || e.type === 'copy') {
        // The finger that was dragging doesn't count any more.
        this.activePointer = null;
        if (e.type === 'cableIn') {
          sfx.cable();
        } else if (e.type === 'cursorGrab') {
          sfx.click();
          this.hintOnce('cursor', 'Click! The mouse cursor is dragging you somewhere.', 2000);
        } else {
          // A copy of you pops out of the paste pad, and the old you stays put.
          this.pieces.leaveCopy(e.ends);
          this.syncSlimeViews();
          sfx.copyPaste();
          this.pixelBurst(e.to.x, e.to.y, 0x3ad07a);
          this.hintOnce(
            'copy',
            'Copy, paste! Eat the old you with your tongue to grow DOUBLE size!',
            3000
          );
        }
      } else if (e.type === 'cableOut') {
        sfx.whoosh();
      } else if (e.type === 'cursorDrop') {
        sfx.clawDrop();
      }
    }
  }

  /** A little burst of square pixels (computer things popping in and out). */
  pixelBurst(x, y, tint) {
    const bits = this.add.particles(x, y, 'pixel', {
      speed: { min: 80, max: 220 },
      lifespan: 500,
      scale: { start: 1, end: 0.2 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    bits.setDepth(11);
    bits.explode(16);
    this.time.delayedCall(600, () => bits.destroy());
  }

  playFactorySounds() {
    for (const e of this.factory.takeEvents()) {
      if (e.type === 'stomp') {
        sfx.stomp();
        this.cameras.main.shake(100, 0.004);
      } else if (e.type === 'steam') {
        sfx.steam();
      } else if (e.type === 'power') {
        sfx.power();
        this.hintOnce('machine', 'The machine is running! Its platform is moving.', 2000);
      } else if (e.type === 'platform') {
        sfx.liftMove();
      } else if (e.type === 'unpower') {
        sfx.grab();
      }
    }
  }

  playSkySounds() {
    for (const e of this.sky.takeEvents()) {
      if (e.type === 'rumble') {
        sfx.rumble();
      } else if (e.type === 'zap') {
        sfx.zap();
        this.cameras.main.shake(120, 0.004);
      } else if (e.type === 'wake') {
        sfx.yawn();
        this.hintOnce('wake', 'You woke up the sleepy cloud! Off it floats.', 2000);
      } else if (e.type === 'blobBack') {
        sfx.grab();
      } else if (e.type === 'fluff') {
        sfx.fluff();
        this.hintOnce('fluff', "Fluffy clouds are soft. Don't sit on one too long!", 2200);
      } else if (e.type === 'fluffSoft') {
        sfx.whoosh();
      } else if (e.type === 'balloonGrab' || e.type === 'rainbowGrab' || e.type === 'kiteGrab') {
        // The finger that touched it doesn't count as letting go.
        this.activePointer = null;
        if (e.type === 'balloonGrab') {
          sfx.balloon();
        } else if (e.type === 'rainbowGrab') {
          sfx.rainbow();
        } else {
          sfx.vine();
          this.hintOnce('kite', 'The wind carries the kite. Tap to let go!', 2500);
        }
      } else if (e.type === 'balloonDrop' || e.type === 'rainbowDrop') {
        sfx.clawDrop();
      } else if (e.type === 'kiteLetGo') {
        sfx.whoosh();
      } else if (e.type === 'kiteStick') {
        sfx.splorch();
      }
    }
  }

  playSpaceSounds() {
    for (const e of this.space.takeEvents()) {
      if (e.type === 'asteroidWarn') {
        sfx.alarm();
        this.hintOnce('asteroid', 'The edge is blinking red: an asteroid is coming!', 2200);
      } else if (e.type === 'asteroid') {
        sfx.asteroid();
      } else if (e.type === 'crash') {
        sfx.crumble();
      } else if (e.type === 'ufoWarn') {
        sfx.ufoWarn();
      } else if (e.type === 'beam') {
        sfx.beam();
      } else if (e.type === 'plantOpen') {
        sfx.hiss();
      } else if (e.type === 'chomp') {
        sfx.snakeSnap();
      } else if (e.type === 'wither') {
        sfx.wither();
        this.showBanner('The alien plant withered away!', 1800);
      } else if (e.type === 'rockGrab') {
        sfx.grab();
        this.hintOnce('rock', 'You got a moon rock! Tap 🪨, then tap where to throw it.', 2600);
      } else if (e.type === 'rockThrow') {
        sfx.throwBomb();
      } else if (e.type === 'rockPoof' || e.type === 'rockHome') {
        sfx.poof();
      } else if (
        e.type === 'teleport' ||
        e.type === 'blast' ||
        e.type === 'flip' ||
        e.type === 'ufoGrab'
      ) {
        // The finger that was dragging doesn't count any more.
        this.activePointer = null;
        if (e.type === 'teleport') {
          sfx.teleport();
        } else if (e.type === 'blast') {
          sfx.rocket();
          this.cameras.main.shake(150, 0.006);
        } else if (e.type === 'flip') {
          sfx.gravity();
          this.hintOnce('flip', 'Whoa! Down is up now!', 1800);
        } else {
          sfx.clawGrab();
          this.hintOnce('ufo', 'Uh oh! The UFO beamed you up!', 1800);
        }
      } else if (e.type === 'ufoDrop') {
        sfx.clawDrop();
      }
    }
  }

  die() {
    if (this.mega.active) {
      this.mega.end();
      this.showMegaControls(false);
      this.megaGfx.clear();
    }
    if (this.jet.active) {
      this.jet.end(this.level, null);
      this.showJetControls(false);
    }
    this.endSplit();
    this.status = 'dying';
    this.deaths += 1;
    this.heldBomb = null;
    this.activePointer = null;
    this.pumping = false;
    this.tongueBanana = false;
    sfx.death();
    this.cameras.main.shake(200, 0.01);
    const c = this.slime.center;
    const drops = this.add.particles(c.x, c.y, 'drop', {
      speed: { min: 150, max: 400 },
      angle: { min: 200, max: 340 },
      gravityY: 900,
      lifespan: 900,
      scale: { start: 1, end: 0.3 },
      alpha: { start: 0.9, end: 0 },
      emitting: false,
    });
    drops.setDepth(11);
    drops.explode(24);
    for (const view of this.slimeViews.values()) {
      view.clear();
    }
    this.slime.ends.forEach(e => {
      e.x = -9999;
      e.y = -9999;
    });
    this.time.delayedCall(1100, () => {
      drops.destroy();
      const boss =
        this.boss ||
        this.crystal ||
        this.bigMachine ||
        this.kingClaw ||
        this.boxer ||
        this.bombird ||
        this.dragon;
      if (boss) {
        // Each hit on a boss is a checkpoint: it keeps its damage.
        boss.resetAfterSlimeDeath();
        if (boss.hp < 3 && boss.hp > 0) {
          const hp = boss.hp;
          const who = this.kingClaw
            ? 'King Claw'
            : this.boxer
              ? 'Boxer Bot'
              : this.bombird
                ? 'The Fried Bombird'
                : this.dragon
                  ? 'The Dragon'
                  : 'The robot';
          this.showBanner(`${who} still has ${hp} hit${hp > 1 ? 's' : ''} left!`, 2000);
        }
      }
      this.respawn();
    });
  }

  respawn() {
    this.canyon.resetAfterDeath();
    this.island.resetAfterDeath();
    this.jungle.resetAfterDeath();
    this.factory.resetAfterDeath();
    this.sky.resetAfterDeath();
    this.space.resetAfterDeath();
    this.candy.resetAfterDeath();
    this.haunted.resetAfterDeath();
    this.computer.resetAfterDeath();
    this.robots.resetAfterDeath();
    this.toys.resetAfterDeath();
    this.forest.resetAfterDeath();
    this.kitchen.resetAfterDeath();
    this.pyramid.resetAfterDeath();
    this.dino.resetAfterDeath();
    this.castle.resetAfterDeath();
    // Slime Armor comes back with a new life.
    this.armor.restore();
    if (this.armor.takeEvents().includes('restore')) {
      sfx.armorOn();
    }
    if (this.armorHud) {
      this.armorHud.setVisible(this.armor.worn);
    }
    this.superStretch.cancel();
    this.superArmed = false;
    if (this.superButton) {
      this.superButton.setScale(1);
    }
    // Blobs stuck in slime machines come back to you.
    this.shots.blobs = this.shots.blobs.filter(b => b.state !== 'inMachine');
    this.endSplit();
    this.shotArmed = false;
    this.warehouse.resetAfterDeath();
    this.aiming = false;
    this.aimPath = null;
    this.tongue.state = 'idle';
    const spot = this.checkpoint
      ? { x: this.checkpoint.x, y: this.checkpoint.y }
      : { x: this.level.start.x, y: this.level.start.y };
    this.slime.spawn(spot);
    this.slime.takeEvents();
    this.time_ = 0;
    this.status = 'playing';
    this.cameras.main.centerOn(spot.x, spot.y);
  }

  restartLevel() {
    this.scene.restart({ levelIndex: this.levelIndex });
  }

  win() {
    if (this.status === 'won') {
      return;
    }
    this.status = 'won';
    this.activePointer = null;
    this.showMegaControls(false);
    this.showJetControls(false);
    if (this.jet.active) {
      this.jet.end(this.level, this.slime);
    }
    sfx.win();
    const tokens = this.tokenCount();
    const score = scoreLevel({ tokens, seconds: this.clock, deaths: this.deaths });
    const progress = loadProgress();
    const isBest = recordFinish(progress, this.levelIndex, this.def.id, { score, tokens });
    if (this.boss) {
      progress.tongue = true;
    }
    if (this.crystal) {
      progress.caveRewards = true;
    }
    if (this.bigMachine) {
      progress.split = true;
    }
    if (this.kingClaw) {
      progress.superStretch = true;
    }
    if (this.boxer) {
      progress.megaSlime = true;
    }
    if (this.bombird) {
      progress.slimeJet = true;
    }
    if (this.dragon) {
      progress.slimeArmor = true;
    }
    saveProgress(progress);
    this.showWinPanel({ tokens, score, isBest, best: progress.best[this.def.id].score });
  }

  showWinPanel({ tokens, score, isBest, best }) {
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    const isLast = this.levelIndex === LEVELS.length - 1;
    const panel = this.add.graphics().setScrollFactor(0).setDepth(300);
    panel.fillStyle(0x000000, 0.55);
    panel.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    panel.fillStyle(0x1e2c4a, 1);
    panel.fillRoundedRect(cx - 300, cy - 230, 600, 460, 30);
    panel.lineStyle(6, 0x7dff7a, 1);
    panel.strokeRoundedRect(cx - 300, cy - 230, 600, 460, 30);

    const title = this.crystal
      ? 'You beat the crystal robot!'
      : this.bigMachine
        ? 'You beat the big machine!'
        : this.kingClaw
          ? 'You beat King Claw!'
          : this.boxer
            ? 'You beat Boxer Bot!'
            : this.bombird
              ? 'You beat the Fried Bombird!'
              : this.dragon
                ? 'You beat the Dragon!'
                : this.boss
                  ? 'You beat the robot!'
                  : 'Level Complete!';
    const lines = [];
    if (this.tokenTotal()) {
      lines.push(`Tokens: ${tokens} / ${this.tokenTotal()}`);
    }
    lines.push(`Score: ${score}`);
    lines.push(isBest ? 'New best score!' : `Best: ${best}`);
    const fixed = obj => obj.setScrollFactor(0).setDepth(301);
    fixed(
      this.add
        .text(cx, cy - 170, title, textStyle(title.length > 24 ? 42 : 52, '#7dff7a'))
        .setOrigin(0.5)
    );
    const reward =
      this.boss || this.crystal || this.bigMachine || this.kingClaw || this.boxer || this.bombird;
    if (isLast && (reward || this.dragon)) {
      // The very last level (with a reward to show, too).
      fixed(
        this.add
          .text(cx, cy - 122, 'You finished Slimy Stretch! 🎉', textStyle(24, '#ffe066'))
          .setOrigin(0.5)
      );
    }
    fixed(
      this.add
        .text(cx, cy - 40, lines.join('\n'), textStyle(34, '#ffffff', { align: 'center' }))
        .setOrigin(0.5)
    );
    if (this.boss) {
      fixed(
        this.add.text(cx, cy + 70, 'You got a TONGUE! 👅', textStyle(32, '#ff9ad5')).setOrigin(0.5)
      );
    } else if (this.crystal) {
      fixed(
        this.add
          .text(cx, cy + 70, 'You got GLOW and SLIME SHOT! 💧', textStyle(30, '#9affc0'))
          .setOrigin(0.5)
      );
    } else if (this.bigMachine) {
      fixed(
        this.add
          .text(
            cx,
            cy + 70,
            'You got SPLIT! Getting hurt splits you in two.',
            textStyle(26, '#ffb070')
          )
          .setOrigin(0.5)
      );
    } else if (this.kingClaw) {
      fixed(
        this.add
          .text(cx, cy + 70, 'You got SUPER STRETCH! 🎯', textStyle(30, '#ff9ad5'))
          .setOrigin(0.5)
      );
      fixed(
        this.add
          .text(cx, cy + 104, 'Tap 🎯, then tap a far-away wall.', textStyle(22, '#ffffff'))
          .setOrigin(0.5)
      );
    } else if (this.boxer) {
      fixed(
        this.add
          .text(cx, cy + 70, 'You got MEGA SLIME! 💪', textStyle(30, '#9affc0'))
          .setOrigin(0.5)
      );
      fixed(
        this.add
          .text(cx, cy + 104, 'Tap 💪 to be a giant for 12 seconds.', textStyle(22, '#ffffff'))
          .setOrigin(0.5)
      );
    } else if (this.bombird) {
      fixed(
        this.add.text(cx, cy + 70, 'You got SLIME JET! 🚀', textStyle(30, '#9affc0')).setOrigin(0.5)
      );
      fixed(
        this.add
          .text(
            cx,
            cy + 104,
            'Tap 🚀 to fly for 10 seconds, with GIANT slime shots.',
            textStyle(22, '#ffffff')
          )
          .setOrigin(0.5)
      );
    } else if (this.dragon) {
      fixed(
        this.add
          .text(cx, cy + 70, 'You got SLIME ARMOR! 🛡️', textStyle(30, '#9adcff'))
          .setOrigin(0.5)
      );
      fixed(
        this.add
          .text(
            cx,
            cy + 104,
            'It blocks one hit, and comes back every life.',
            textStyle(22, '#ffffff')
          )
          .setOrigin(0.5)
      );
    } else if (isLast) {
      fixed(
        this.add
          .text(cx, cy + 70, 'You finished Slimy Stretch!', textStyle(30, '#ffe066'))
          .setOrigin(0.5)
      );
    }

    const opts = { fixed: true, depth: 302, width: 170, height: 70, fontSize: 28 };
    makeButton(this, cx - 190, cy + 160, 'Levels', () => this.scene.start('Levels'), {
      ...opts,
      color: 0x3a5a9a,
    });
    makeButton(this, cx, cy + 160, 'Again', () => this.restartLevel(), {
      ...opts,
      color: 0x3a5a9a,
    });
    if (!isLast) {
      makeButton(
        this,
        cx + 190,
        cy + 160,
        'Next ➜',
        () => this.scene.start('Game', { levelIndex: this.levelIndex + 1 }),
        opts
      );
    }
  }

  showBanner(message, duration) {
    if (this.banner) {
      this.banner.destroy();
    }
    const text = this.add
      .text(
        GAME_WIDTH / 2,
        this.isBoss ? 200 : 140,
        message,
        textStyle(32, '#ffffff', {
          backgroundColor: '#00000088',
          padding: { x: 18, y: 10 },
          align: 'center',
          wordWrap: { width: GAME_WIDTH - 120 },
        })
      )
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(250);
    this.banner = text;
    this.tweens.add({
      targets: text,
      alpha: 0,
      delay: duration,
      duration: 400,
      onComplete: () => text.destroy(),
    });
  }

  // ------------------------------------------------------------------ drawing

  render(dt) {
    this.drawCanyonTiles();
    drawSkyTiles(this.dynGfx, this.sky, this.clock);
    drawSpaceTiles(this.dynGfx, this.space, this.clock);
    drawCandyTiles(this.dynGfx, this.candy, this.clock);
    drawHauntedTiles(this.dynGfx, this.haunted, this.clock);
    drawComputerTiles(this.dynGfx, this.computer, this.clock);
    drawRobotsTiles(this.dynGfx, this.robots, this.clock);
    drawToysTiles(this.dynGfx, this.toys, this.clock);
    drawForestTiles(this.dynGfx, this.forest, this.clock);
    drawKitchenTiles(this.dynGfx, this.kitchen, this.clock);
    drawPyramidTiles(this.dynGfx, this.pyramid, this.sky);
    drawDinoTiles(this.dynGfx, this.dino, this.sky, this.clock);
    drawCastleTiles(this.dynGfx, this.castle, this.clock);
    if (this.kingClaw) {
      drawIcedWalls(this.dynGfx, this.kingClaw);
    }
    this.drawWind();
    this.fluidGfx.clear();
    drawFluids(this.fluidGfx, this.level, this.clock);

    const fx = this.fxGfx;
    fx.clear();
    this.drawJungleBehind(fx);
    drawSkyBehind(fx, this.sky, this.clock);
    drawSpaceBehind(fx, this.space, this.clock);
    drawHauntedBehind(fx, this.haunted, this.jungle, this.sky, this.clock);
    drawComputerBehind(fx, this.computer, this.clock);
    drawRobotsBehind(fx, this.robots, this.clock);
    drawToysBehind(fx, this.toys, this.clock);
    drawForestBehind(fx, this.forest, this.clock);
    drawKitchenBehind(fx, this.kitchen, this.clock);
    drawPyramidBehind(fx, this.pyramid, this.clock);
    drawDinoBehind(fx, this.dino, this.clock);
    drawCastleBehind(fx, this.castle, this.clock);
    drawSlimeJet(fx, this.jet, this.clock);
    this.drawLasers(fx);
    this.drawGates(fx);
    this.drawTongue(fx);
    this.drawReach(fx);

    const over = this.overGfx;
    over.clear();
    this.drawChaser(over);
    this.drawCannons(over);
    this.drawClaws(over);
    this.drawBombBlasts(over, dt);
    this.drawBoulders(over);
    this.drawCave(over);
    this.drawIsland(over);
    this.drawJungle(over);
    drawFactory(over, this.factory, this.clock);
    drawSky(over, this.sky, this.clock);
    drawSpace(over, this.space, this.clock);
    drawCandy(over, this.candy, this.clock, this.slime);
    drawHauntedOver(over, this.haunted, this.slime);
    drawComputerOver(over, this.computer, this.clock);
    drawRobotsOver(over, this.robots, this.clock);
    drawToysOver(over, this.toys, this.clock);
    drawForestOver(over, this.forest, this.clock, this.slime);
    drawKitchenOver(over, this.kitchen, this.clock);
    drawPyramidOver(over, this.pyramid, this.clock);
    drawDinoOver(over, this.dino, this.clock, this.slime);
    drawCastleOver(over, this.castle, this.clock);
    if (this.dragon) {
      drawDragon(over, this.dragon, this.clock, this.bossBar);
    }
    if (this.bombird) {
      drawBombird(over, this.bombird, this.clock, this.bossBar);
    }
    if (this.kingClaw) {
      drawKingClaw(over, this.kingClaw, this.clock, this.bossBar);
    }
    if (this.boxer) {
      drawBoxer(over, this.boxer, this.clock, this.bossBar);
    }
    if (this.bigMachine) {
      drawBigMachine(over, this.bigMachine, this.clock, this.bossBar);
    }
    this.drawBlobs(over);
    if (this.crystal) {
      this.drawCrystal(over);
    }
    this.drawCarriedKeys(over);
    if (this.boss) {
      this.drawBoss(over);
      this.drawBombs();
    }

    const visible = ['playing', 'won', 'won-wait', 'crushed'];
    // Inside a cannon the slime is hidden (the cannon draws a peek of it).
    // Inside a seagull's tummy the slime is hidden too, and so is a slime
    // spinning around with a secret bookcase.
    // While you're Mega Slime, the giant is drawn instead.
    const hidden =
      this.warehouse.inCannon !== null ||
      this.island.eaten ||
      this.haunted.spinning !== null ||
      this.mega.active;
    if (visible.includes(this.status)) {
      const blobs = this.shots.size(this.island.lost);
      // A fresh piece (or one whose armor just broke) blinks while nothing can hurt it.
      const blink =
        (this.safeTime > 0 || this.armor.protecting) && Math.floor(this.clock * 12) % 2 === 0;
      for (const piece of this.pieces.list) {
        const s = piece.slime;
        const view = this.viewOf(s);
        const size = blobs * drawScale(piece.size);
        if (s === this.slime) {
          const look = s.heldEnd ? s.finger : s.ends[1 - s.lead];
          if (blink || hidden) {
            view.clear();
          } else {
            view.draw(s, dt, look, size, this.hasCaveRewards);
          }
        } else {
          view.draw(s, dt, s.ends[1 - s.lead], size, this.hasCaveRewards);
        }
      }
      // Copies of you left behind by copy-paste pads sit still, a bit see-through.
      for (const copy of this.pieces.copies) {
        const view = this.viewOf(copy.slime);
        view.draw(copy.slime, dt, this.slime.center, drawScale(copy.size), false, true);
      }
    }
    this.armorGfx.clear();
    const armored = this.armor.worn && visible.includes(this.status) && !hidden;
    if (armored) {
      const blobs = this.shots.size(this.island.lost);
      drawSlimeArmor(
        this.armorGfx,
        this.slime,
        blobs * drawScale(this.pieces.active.size),
        this.clock
      );
    }
    drawMegaSlime(this.megaGfx, this.mega, this.clock);
    this.drawDarkness();
  }

  /** Dark levels: everything is black except near the slime and glowing crystals. */
  createDarkness() {
    // With Glow, the slime lights up the whole cave.
    if (!this.def.dark || this.hasCaveRewards) {
      this.darkness = null;
      return;
    }
    this.darkness = this.add
      .renderTexture(0, 0, GAME_WIDTH, GAME_HEIGHT)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(140);
    this.lightBrush = this.make.image({ key: 'light', add: false }).setOrigin(0.5);
  }

  drawDarkness() {
    if (!this.darkness) {
      return;
    }
    const cam = this.cameras.main;
    const rt = this.darkness;
    rt.clear();
    rt.fill(0x000000, 0.94);
    const light = (x, y, scale) => {
      this.lightBrush.setScale(scale);
      rt.erase(this.lightBrush, x - cam.scrollX, y - cam.scrollY);
    };
    const c = this.slime.center;
    light(c.x, c.y, 1.6 + 0.05 * Math.sin(this.clock * 3));
    for (const crystal of this.level.crystals) {
      light(crystal.x, crystal.y, 1.1);
    }
    if (this.level.exit) {
      light(this.level.exit.x, this.level.exit.y, 0.5);
    }
  }

  drawCave(g) {
    // Stalactites
    for (const s of this.cave.stalactites) {
      if (s.state === 'gone') {
        continue;
      }
      const dx = s.state === 'shaking' ? (Math.random() - 0.5) * 6 : 0;
      g.fillStyle(0x8a8fa6, 1);
      g.fillTriangle(s.x - 14 + dx, s.y - 16, s.x + 14 + dx, s.y - 16, s.x + dx, s.y + 20);
      g.fillStyle(0xc4c8da, 1);
      g.fillTriangle(s.x - 6 + dx, s.y - 16, s.x + 2 + dx, s.y - 16, s.x - 1 + dx, s.y + 8);
    }
    // Bats
    this.level.bats.forEach((bat, i) => {
      const p = batPosition(bat, i, this.clock);
      g.fillStyle(0x2a2233, 1);
      g.fillCircle(p.x, p.y, 7);
      const wing = p.flap ? -10 : 6;
      g.fillTriangle(p.x - 4, p.y, p.x - 22, p.y + wing, p.x - 10, p.y + 6);
      g.fillTriangle(p.x + 4, p.y, p.x + 22, p.y + wing, p.x + 10, p.y + 6);
      g.fillStyle(0xff4040, 1);
      g.fillCircle(p.x - 3, p.y - 2, 1.5);
      g.fillCircle(p.x + 3, p.y - 2, 1.5);
    });
    // Glowing crystals
    for (const c of this.level.crystals) {
      const pulse = 0.7 + 0.3 * Math.sin(this.clock * 2 + c.x);
      g.fillStyle(0x7ff0ff, 0.25 * pulse);
      g.fillCircle(c.x, c.y, 26);
      g.fillStyle(0x9ff6ff, 1);
      g.fillTriangle(c.x - 10, c.y + 18, c.x - 2, c.y - 16, c.x + 4, c.y + 18);
      g.fillStyle(0x5fd8f0, 1);
      g.fillTriangle(c.x + 2, c.y + 18, c.x + 10, c.y - 6, c.x + 14, c.y + 18);
    }
    // Mining machines and their pickaxes
    for (const m of this.cave.machines) {
      const x = m.col * TILE;
      const y = m.row * TILE;
      g.fillStyle(0xd9a21b, 1);
      g.fillRoundedRect(x + 2, y + 6, TILE - 4, TILE - 6, 6);
      g.fillStyle(0x3b3b3b, 1);
      g.fillCircle(x + 14, y + TILE - 6, 6);
      g.fillCircle(x + TILE - 14, y + TILE - 6, 6);
      g.fillStyle(0xff3030, 1);
      g.fillCircle(x + TILE / 2, y + 20, 4);
      const { pivot, head, angle } = pickaxe(m, this.cave.time);
      g.lineStyle(6, 0x7a4a24, 1);
      g.lineBetween(pivot.x, pivot.y, head.x, head.y);
      // The pick's head: a curved blade across the end of the handle.
      const nx = -Math.sin(angle);
      const ny = Math.cos(angle);
      g.lineStyle(7, 0x9aa3ad, 1);
      g.lineBetween(
        head.x - nx * PICK_RADIUS,
        head.y - ny * PICK_RADIUS,
        head.x + nx * PICK_RADIUS,
        head.y + ny * PICK_RADIUS
      );
      g.fillStyle(0xd8dee6, 1);
      g.fillCircle(head.x + nx * PICK_RADIUS, head.y + ny * PICK_RADIUS, 4);
      g.fillCircle(head.x - nx * PICK_RADIUS, head.y - ny * PICK_RADIUS, 4);
    }
    // Rails and mine carts
    for (const cart of this.cave.carts) {
      const railY = (cart.row + 1) * TILE - 6;
      g.lineStyle(4, 0x6a5a4a, 1);
      g.lineBetween(cart.minCol * TILE, railY, (cart.maxCol + 1) * TILE, railY);
      for (let col = cart.minCol; col <= cart.maxCol; col++) {
        g.fillStyle(0x4a3a2a, 1);
        g.fillRect(col * TILE + 6, railY - 2, 6, 6);
        g.fillRect(col * TILE + 30, railY - 2, 6, 6);
      }
      const top = cart.row * TILE + 6;
      g.fillStyle(0x6b4a2e, 1);
      g.fillRect(cart.x - 22, top, 44, TILE - 16);
      g.lineStyle(3, 0x3a2614, 1);
      g.strokeRect(cart.x - 22, top, 44, TILE - 16);
      g.fillStyle(0x222222, 1);
      g.fillCircle(cart.x - 12, railY - 4, 6);
      g.fillCircle(cart.x + 12, railY - 4, 6);
    }
    for (const b of this.blasts) {
      const k = b.age / 0.5;
      g.fillStyle(0xffd040, Math.max(0, 1 - k));
      g.fillCircle(b.x, b.y, 40 * (0.4 + k * 0.6));
    }
  }

  /** Rope bridges and hammocks dip down where the slime is standing on them. */
  drawSwingTiles(g) {
    const feet = this.slime.ends.filter(e => e.state === 'stuck' && !this.slime.isFalling);
    const dipAt = (x, top) => {
      let dip = 0;
      for (const e of feet) {
        if (Math.abs(e.y + END_RADIUS - top) < 8) {
          dip = Math.max(dip, 8 * Math.exp(-(((e.x - x) / 40) ** 2)));
        }
      }
      return dip;
    };
    const bounce = Math.max(0, 1 - (this.island.time - this.island.lastBounce) * 3);
    for (const t of this.swingTiles) {
      const x = t.col * TILE;
      const y = t.row * TILE;
      if (t.kind === TileKind.BRIDGE) {
        drawBridge(g, x, y, dipAt(x, y), dipAt(x + TILE, y));
      } else if (t.kind === TileKind.FLOWER) {
        drawFlower(g, x, y, dipAt(x + TILE / 2, y) + bounce * 10);
      } else {
        drawHammock(g, x, y, dipAt(x + TILE / 2, y) + bounce * 10);
      }
    }
  }

  drawIsland(g) {
    const island = this.island;
    // Waves washing over the sand.
    const cover = island.waveNow(this.time_);
    const { warn } = waveState(island.waves, this.time_);
    this.level.tiles.forEach((row, r) =>
      row.forEach((kind, c) => {
        if (kind !== TileKind.SAND || this.level.tiles[r - 1]?.[c] === TileKind.SAND) {
          return;
        }
        const x = c * TILE;
        const top = r * TILE;
        if (cover) {
          const left = Math.max(x, cover.left);
          const right = Math.min(x + TILE, cover.right);
          if (right > left) {
            const wobble = Math.sin(this.clock * 6 + c) * 3;
            g.fillStyle(0x2f8fff, 0.75);
            g.fillRect(left, top - WAVE_DEPTH + wobble, right - left, WAVE_DEPTH - wobble);
            g.fillStyle(0xe8f6ff, 0.95);
            g.fillRect(left, top - WAVE_DEPTH + wobble, right - left, 5);
          }
        } else if (warn) {
          // Foam building up at the water's edge: a wave is coming!
          g.fillStyle(0xffffff, 0.25 + 0.25 * Math.sin(this.clock * 10));
          g.fillRect(x, top - 6, TILE, 6);
        }
      })
    );
    // Coconuts
    for (const nut of island.coconuts) {
      if (nut.state === 'gone') {
        continue;
      }
      const dx = nut.state === 'shaking' ? (Math.random() - 0.5) * 5 : 0;
      g.fillStyle(0x5a3a1c, 1);
      g.fillCircle(nut.x + dx, nut.y, 13);
      g.fillStyle(0x3a2410, 1);
      g.fillCircle(nut.x - 4 + dx, nut.y - 3, 2);
      g.fillCircle(nut.x + 3 + dx, nut.y - 4, 2);
      g.fillCircle(nut.x + dx, nut.y + 2, 2);
    }
    // Crabs
    for (const crab of island.crabs) {
      this.drawCrab(g, crab);
    }
    // Treasure chests glint.
    island.chests.forEach(chest => {
      if (!chest.taken && Math.sin(this.clock * 3 + chest.x) > 0.9) {
        g.fillStyle(0xffffff, 0.9);
        g.fillCircle(chest.x + 14, chest.y - 6, 3);
      }
    });
    // Spare blobs of slime left behind by a seagull.
    for (const b of island.spares) {
      const bob = Math.sin(this.clock * 4 + b.x) * 3;
      g.fillStyle(0x55e05a, 0.3);
      g.fillCircle(b.x, b.y + bob, 18);
      g.fillStyle(0x55e05a, 0.8);
      g.fillCircle(b.x, b.y + bob, 11);
      g.fillStyle(0xffffff, 0.6);
      g.fillCircle(b.x - 3, b.y - 4 + bob, 3);
    }
    // Seagulls, and the shadow where one is about to land.
    for (const gull of island.gulls) {
      if (gull.state === 'aim' || gull.state === 'swoop') {
        const t = gull.target;
        const pulse = 0.5 + 0.5 * Math.sin(this.clock * 14);
        g.fillStyle(0x000000, 0.2);
        g.fillCircle(t.x, t.y, GULL_GRAB_RADIUS);
        g.lineStyle(3, 0xffffff, 0.4 + 0.5 * pulse);
        g.strokeCircle(t.x, t.y, GULL_GRAB_RADIUS);
      }
      this.drawGull(g, gull);
    }
  }

  /** Leafy traps and tipping leaves, which come and go. */
  drawJungleTiles(g) {
    for (const t of this.jungle.traps) {
      if (t.state === 'solid') {
        drawLeafyTrap(g, t.col * TILE, t.row * TILE);
      } else if (t.timer < 1) {
        // Growing back.
        drawLeafyTrap(g, t.col * TILE, t.row * TILE, 0.35 * (1 - t.timer));
      }
    }
    for (const leaf of this.jungle.leaves) {
      const width = (leaf.to - leaf.from + 1) * TILE;
      let tilt = this.jungle.leafTilt(leaf);
      if (leaf.state === 'down' && leaf.timer < 0.3) {
        tilt = leaf.timer / 0.3; // tipping back up
      }
      drawTippingLeaf(g, leaf.from * TILE, leaf.row * TILE, width, tilt);
    }
  }

  /** Jungle things the slime goes in front of: logs, vines, ziplines, piranhas. */
  drawJungleBehind(g) {
    const jungle = this.jungle;
    if (this.themeName === 'jungle') {
      this.drawPiranhas(g);
    }
    for (const log of jungle.logs) {
      const y = log.row * TILE - 4 + Math.sin(this.clock * 2 + log.x * 0.01) * 1.5;
      const left = log.x - LOG_WIDTH / 2;
      g.fillStyle(0x7a4e26, 1);
      g.fillRoundedRect(left, y, LOG_WIDTH, 22, 10);
      g.fillStyle(0x5a3618, 1);
      g.fillRect(left + 14, y + 7, 30, 3);
      g.fillRect(left + 52, y + 13, 24, 3);
      g.fillStyle(0xc89a62, 1);
      g.fillEllipse(left + LOG_WIDTH - 6, y + 11, 10, 20);
      g.lineStyle(2, 0x7a4e26, 1);
      g.strokeEllipse(left + LOG_WIDTH - 6, y + 11, 5, 10);
      g.fillStyle(0x5cb84e, 1);
      g.fillEllipse(left + 30, y + 1, 12, 6);
    }
    for (const zip of jungle.ziplines) {
      g.fillStyle(0x6a4a24, 1);
      g.fillCircle(zip.from.x, zip.from.y, 6);
      g.fillCircle(zip.to.x, zip.to.y, 6);
      g.lineStyle(3, 0x3a3a3a, 1);
      g.lineBetween(zip.from.x, zip.from.y, zip.to.x, zip.to.y);
      // The handle: a wheel on the cable with a bar to hold.
      g.lineStyle(4, 0x888888, 1);
      g.lineBetween(zip.x - 10, zip.y + ZIP_GRIP, zip.x, zip.y);
      g.lineBetween(zip.x + 10, zip.y + ZIP_GRIP, zip.x, zip.y);
      g.fillStyle(0xd0d0d0, 1);
      g.fillCircle(zip.x, zip.y, 8);
      g.fillStyle(0x666666, 1);
      g.fillCircle(zip.x, zip.y, 3);
      g.lineStyle(8, zip.state === 'ready' ? 0xff5a3a : 0x9a6a5a, 1);
      g.lineBetween(zip.x - 16, zip.y + ZIP_GRIP, zip.x + 16, zip.y + ZIP_GRIP);
    }
    jungle.vines.forEach((vine, i) => {
      if (vine.chandelier) {
        // (Chandeliers are drawn by hauntedView.js.)
        return;
      }
      // An empty vine sways a little in the breeze.
      const riding = jungle.onVine === i;
      const sway = riding ? 0 : Math.sin(this.clock * 1.3 + i) * 0.05;
      const tip = vineTip(vine, vine.angle + sway);
      const bend = riding ? -vine.omega * 6 : 0;
      const pts = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        const curve = Math.sin(t * Math.PI) * bend;
        pts.push({
          x: vine.x + (tip.x - vine.x) * t + curve * Math.cos(vine.angle),
          y: vine.y + (tip.y - vine.y) * t,
        });
      }
      g.lineStyle(5, 0x3d7a2a, 1);
      for (let k = 0; k < pts.length - 1; k++) {
        g.lineBetween(pts[k].x, pts[k].y, pts[k + 1].x, pts[k + 1].y);
      }
      g.fillStyle(0x5cb84e, 1);
      for (let k = 1; k < pts.length; k += 2) {
        g.fillEllipse(pts[k].x + (k % 4 === 1 ? 6 : -6), pts[k].y, 12, 6);
      }
      g.fillStyle(0x2f6a22, 1);
      g.fillCircle(tip.x, tip.y, 6);
    });
  }

  /** Little piranhas jumping out of the river now and then. */
  drawPiranhas(g) {
    this.level.tiles.forEach((row, r) =>
      row.forEach((kind, c) => {
        const surface = this.level.tiles[r - 1]?.[c];
        const water = k => k === TileKind.WATER || k === TileKind.LOG;
        if (kind !== TileKind.WATER || water(surface) || (c * 7 + r) % 3 !== 0) {
          return;
        }
        const t = (this.clock + c * 1.7) % 3.5;
        if (t > 0.9) {
          return;
        }
        const k = t / 0.9;
        const x = (c + 0.5) * TILE + (k - 0.5) * 36;
        const y = r * TILE + 8 - Math.sin(k * Math.PI) * 54;
        const dir = c % 2 ? 1 : -1;
        g.fillStyle(0x6a7a8a, 1);
        g.fillEllipse(x, y, 22, 14);
        g.fillStyle(0xe2462e, 1);
        g.fillEllipse(x, y + 3, 16, 7);
        g.fillStyle(0x6a7a8a, 1);
        g.fillTriangle(x - dir * 10, y, x - dir * 18, y - 7, x - dir * 18, y + 7);
        g.fillStyle(0xffffff, 1);
        g.fillTriangle(x + dir * 6, y + 2, x + dir * 9, y + 2, x + dir * 7, y + 6);
        g.fillStyle(0x000000, 1);
        g.fillCircle(x + dir * 5, y - 3, 1.8);
      })
    );
  }

  /** Jungle things drawn over the slime: monkeys, bananas, snakes, quicksand. */
  drawJungle(g) {
    const jungle = this.jungle;
    for (const m of jungle.monkeys) {
      this.drawMonkey(g, m);
    }
    for (const b of jungle.bananas) {
      this.drawBanana(g, b.x, b.y, b.age * 12);
    }
    if (this.tongueBanana && this.tongue.active) {
      this.drawBanana(g, this.tongue.tip.x, this.tongue.tip.y, 0);
    }
    for (const s of jungle.snakes) {
      this.drawSnake(g, s);
    }
    // Sinking into quicksand: sand creeps up over the slime, with bubbles.
    const sink = jungle.sink;
    if (sink > 0 && this.status === 'playing') {
      for (const e of this.slime.ends) {
        if (e.state !== 'stuck') {
          continue;
        }
        const h = 6 + sink * 26;
        const bottom = e.y + END_RADIUS + 4;
        g.fillStyle(0xc49a52, 1);
        g.fillEllipse(e.x, bottom - h / 2, 44, h);
        g.fillStyle(0xdcb46a, 1);
        g.fillEllipse(e.x, bottom - h + 2, 40, 6);
        for (let i = 0; i < 3; i++) {
          const k = (this.clock * 1.5 + i / 3) % 1;
          g.fillStyle(0xe8cc8a, 1 - k);
          g.fillCircle(e.x - 14 + i * 14, bottom - h - k * 16, 3 + k * 2);
        }
      }
      if (sink > 0.4) {
        const c = this.slime.center;
        const flash = Math.sin(this.clock * 16) > 0 ? 0xff3030 : 0xffffff;
        g.fillStyle(flash, 1);
        g.fillRoundedRect(c.x - 4, c.y - 62, 8, 22, 3);
        g.fillCircle(c.x, c.y - 32, 4);
      }
    }
  }

  drawBanana(g, x, y, spin) {
    g.lineStyle(7, 0xffd23a, 1);
    g.beginPath();
    g.arc(x, y, 9, spin, spin + 2.4);
    g.strokePath();
    g.fillStyle(0x6a4a24, 1);
    g.fillCircle(x + Math.cos(spin) * 9, y + Math.sin(spin) * 9, 2.5);
  }

  drawMonkey(g, m) {
    const x = m.x;
    const y = m.y + 6;
    if (m.state === 'hiding') {
      // Hiding in a leafy bush, just its eyes peeking out.
      g.fillStyle(0x3f8f3a, 1);
      g.fillCircle(x - 12, y + 4, 14);
      g.fillCircle(x + 12, y + 4, 14);
      g.fillCircle(x, y - 6, 16);
      if (Math.sin(this.clock * 2 + x) > -0.3) {
        g.fillStyle(0xffffff, 1);
        g.fillCircle(x - 5, y - 4, 3);
        g.fillCircle(x + 5, y - 4, 3);
        g.fillStyle(0x000000, 1);
        g.fillCircle(x - 5, y - 4, 1.5);
        g.fillCircle(x + 5, y - 4, 1.5);
      }
      return;
    }
    const brown = 0x7a4a24;
    const face = 0xe0b088;
    // Curly tail
    g.lineStyle(4, brown, 1);
    g.beginPath();
    g.arc(x + 16, y + 6, 9, -Math.PI / 2, Math.PI);
    g.strokePath();
    g.fillStyle(brown, 1);
    g.fillEllipse(x, y + 8, 26, 22);
    g.fillCircle(x, y - 10, 13);
    g.fillCircle(x - 13, y - 12, 6);
    g.fillCircle(x + 13, y - 12, 6);
    g.fillStyle(face, 1);
    g.fillCircle(x - 13, y - 12, 3);
    g.fillCircle(x + 13, y - 12, 3);
    g.fillEllipse(x, y - 7, 18, 14);
    g.fillEllipse(x, y + 10, 14, 12);
    g.fillStyle(0x000000, 1);
    g.fillCircle(x - 4, y - 11, 2);
    g.fillCircle(x + 4, y - 11, 2);
    g.lineStyle(2, 0x5a3418, 1);
    g.lineBetween(x - 4, y - 4, x + 4, y - 4);
    if (m.state === 'windup') {
      // Arm up, holding a banana: it's about to throw!
      g.lineStyle(5, brown, 1);
      g.lineBetween(x - 8, y, x - 16, y - 24);
      this.drawBanana(g, x - 18, y - 30, -1);
    }
  }

  drawSnake(g, s) {
    const head = this.jungle.snakeHead(s);
    const top = { x: s.x, y: s.top };
    const shake = s.state === 'warn' ? Math.sin(this.clock * 50) * 3 : 0;
    // A wiggly body hanging down from the branch.
    const len = head.y - top.y;
    const n = Math.max(3, Math.round(len / 8));
    let prev = top;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const p = {
        x:
          top.x + (head.x - top.x) * t + Math.sin(t * 9 + this.clock * 4) * 5 * (1 - t) + shake * t,
        y: top.y + len * t,
      };
      g.lineStyle(SNAKE_RADIUS * 1.4, 0x4f9a2a, 1);
      g.lineBetween(prev.x, prev.y, p.x, p.y);
      prev = p;
    }
    g.fillStyle(0x4f9a2a, 1);
    g.fillCircle(top.x, top.y + 4, SNAKE_RADIUS * 0.8);
    const hx = prev.x;
    const hy = head.y;
    if (s.state === 'warn' || s.state === 'strike') {
      // Flicking tongue.
      g.lineStyle(2, 0xff3040, 1);
      g.lineBetween(hx, hy + 8, hx, hy + 16 + Math.sin(this.clock * 40) * 3);
    }
    g.fillStyle(0x3f8a22, 1);
    g.fillEllipse(hx, hy + 2, 20, 16);
    g.fillStyle(0xffe066, 1);
    g.fillCircle(hx - 5, hy, 3.5);
    g.fillCircle(hx + 5, hy, 3.5);
    g.fillStyle(0x000000, 1);
    g.fillRect(hx - 5.5, hy - 2.5, 1.5, 5);
    g.fillRect(hx + 4.5, hy - 2.5, 1.5, 5);
    const biting = s.state === 'strike' || s.state === 'hold';
    if (biting) {
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(hx - 5, hy + 7, hx - 2, hy + 7, hx - 3.5, hy + 13);
      g.fillTriangle(hx + 2, hy + 7, hx + 5, hy + 7, hx + 3.5, hy + 13);
    }
  }

  drawCrab(g, crab) {
    if (crab.state === 'smashed') {
      // Squashed flat by Mega Slime: it's gone.
      return;
    }
    const flipped = crab.state !== 'walk';
    const x = crab.x;
    const y = crab.y + 2;
    const walk = flipped ? 0 : Math.sin(this.clock * 16 + x) * 3;
    g.fillStyle(0xe2462e, 1);
    // Legs (wiggling in the air when it's on its back).
    g.lineStyle(3, 0xb8301c, 1);
    const legY = flipped ? y - 8 : y + 8;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const wiggle = flipped ? Math.sin(this.clock * 20 + i) * 4 : walk * (i % 2 ? 1 : -1);
        g.lineBetween(x + side * (6 + i * 4), y, x + side * (14 + i * 4), legY + wiggle);
      }
    }
    g.fillStyle(0xe2462e, 1);
    g.fillEllipse(x, y, 34, 22);
    if (flipped) {
      g.fillStyle(0xf28a6a, 1);
      g.fillEllipse(x, y + 2, 24, 12);
      if (crab.state === 'ko') {
        // Seeing stars.
        g.fillStyle(0xffe066, 1);
        for (let i = 0; i < 3; i++) {
          const a = this.clock * 4 + (i * Math.PI * 2) / 3;
          g.fillCircle(x + Math.cos(a) * 16, y - 18 + Math.sin(a) * 5, 3);
        }
      }
      return;
    }
    // Claws
    const snap = Math.sin(this.clock * 8 + x) > 0 ? 4 : 0;
    for (const side of [-1, 1]) {
      g.fillStyle(0xe2462e, 1);
      g.fillCircle(x + side * 20, y - 10, 7);
      g.fillStyle(0x7a1a0a, 1);
      g.fillTriangle(
        x + side * 20,
        y - 12,
        x + side * 28,
        y - 16 - snap,
        x + side * 28,
        y - 8 + snap
      );
    }
    // Eyes on stalks
    g.lineStyle(2, 0xb8301c, 1);
    g.lineBetween(x - 5, y - 8, x - 6, y - 16);
    g.lineBetween(x + 5, y - 8, x + 6, y - 16);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(x - 6, y - 17, 4);
    g.fillCircle(x + 6, y - 17, 4);
    g.fillStyle(0x000000, 1);
    g.fillCircle(x - 6 + crab.dir, y - 17, 2);
    g.fillCircle(x + 6 + crab.dir, y - 17, 2);
  }

  drawGull(g, gull) {
    // All seagulls look exactly the same: you can never tell which is which!
    const x = gull.x;
    const y = gull.y;
    const flap = Math.sin(this.clock * (gull.state === 'swoop' ? 4 : 12)) * 10;
    const full = gull.state === 'eat';
    g.fillStyle(0xf4f4f4, 1);
    g.fillEllipse(x, y, full ? 44 : 36, full ? 26 : 18);
    g.fillStyle(0xd8dde4, 1);
    g.fillTriangle(x - 6, y - 2, x - 34, y - 6 - flap, x - 10, y + 6);
    g.fillTriangle(x + 6, y - 2, x + 34, y - 6 - flap, x + 10, y + 6);
    g.fillStyle(0x888e96, 1);
    g.fillTriangle(x - 30, y - 6 - flap, x - 34, y - 6 - flap, x - 24, y - 2 - flap * 0.6);
    g.fillTriangle(x + 30, y - 6 - flap, x + 34, y - 6 - flap, x + 24, y - 2 - flap * 0.6);
    const hx = x + gull.dir * 16;
    g.fillStyle(0xf4f4f4, 1);
    g.fillCircle(hx, y - 6, 8);
    g.fillStyle(0xffb020, 1);
    g.fillTriangle(hx + gull.dir * 6, y - 8, hx + gull.dir * 18, y - 5, hx + gull.dir * 6, y - 3);
    g.fillStyle(0x000000, 1);
    g.fillCircle(hx + gull.dir * 3, y - 8, 1.8);
    if (gull.state === 'carry') {
      // Little feet holding on.
      g.lineStyle(2, 0xffb020, 1);
      g.lineBetween(x - 4, y + 8, x - 6, y + 16);
      g.lineBetween(x + 4, y + 8, x + 6, y + 16);
    }
  }

  drawBlobs(g) {
    for (const b of this.shots.blobs) {
      if (b.giant) {
        drawGiantShot(g, b);
        continue;
      }
      g.fillStyle(0x55e05a, 0.75);
      g.fillCircle(b.x, b.y, BLOB_RADIUS);
      g.lineStyle(2, 0x1f8f35, 0.9);
      g.strokeCircle(b.x, b.y, BLOB_RADIUS);
      g.fillStyle(0xffffff, 0.5);
      g.fillCircle(b.x - 2, b.y - 3, 2);
    }
  }

  drawCrystal(g) {
    const boss = this.crystal;
    const r = boss.rect;
    const cracked = boss.state === 'broken';
    const wobble = boss.state === 'windup' || boss.state === 'slamWindup';
    const dx = wobble ? (Math.random() - 0.5) * 4 : 0;
    if (!boss.defeated) {
      // Legs
      g.fillStyle(0x5a6a8a, 1);
      g.fillRect(r.left + 14 + dx, r.bottom - 30, 22, 30);
      g.fillRect(r.right - 36 + dx, r.bottom - 30, 22, 30);
      // Crystal body: a big faceted gem.
      const color = cracked ? 0x6a7aa0 : 0x8fe8ff;
      g.fillStyle(color, cracked ? 0.6 : 0.85);
      g.fillPoints(
        [
          { x: boss.x + dx, y: r.top },
          { x: r.right + dx, y: r.top + 40 },
          { x: r.right - 10 + dx, y: r.bottom - 30 },
          { x: r.left + 10 + dx, y: r.bottom - 30 },
          { x: r.left + dx, y: r.top + 40 },
        ],
        true
      );
      g.lineStyle(3, 0xffffff, 0.7);
      g.lineBetween(boss.x + dx, r.top, boss.x + dx, r.bottom - 30);
      g.lineBetween(r.left + dx, r.top + 40, r.right + dx, r.top + 40);
      if (cracked) {
        g.lineStyle(3, 0x1a1a2a, 1);
        g.lineBetween(boss.x - 30, r.top + 20, boss.x - 5, r.top + 60);
        g.lineBetween(boss.x - 5, r.top + 60, boss.x + 25, r.top + 45);
      }
      // Eyes
      g.fillStyle(0xff3080, 1);
      g.fillCircle(boss.x - 18 + boss.dir * 6, r.top + 34, 6);
      g.fillCircle(boss.x + 18 + boss.dir * 6, r.top + 34, 6);
      // The orbs still left, glowing brightly when you can eat one.
      const orb = boss.orbSpot;
      for (let i = 0; i < boss.hp; i++) {
        const ox = orb.x + (i - (boss.hp - 1) / 2) * 22;
        g.fillStyle(0xffe066, cracked ? 1 : 0.35);
        g.fillCircle(ox, orb.y, cracked ? 10 + Math.sin(this.clock * 12) * 2 : 7);
      }
    }
    if (boss.slamWave > 0) {
      const k = 1 - boss.slamWave / 0.4;
      const from = boss.x + (boss.dir * CRYSTAL_WIDTH) / 2;
      g.fillStyle(0xc0f0ff, 0.6 * (1 - k));
      g.fillRect(Math.min(from, from + boss.dir * 200 * k), boss.floorY - 30, 200 * k, 30);
    }
    for (const s of boss.shards) {
      g.fillStyle(0x9ff6ff, 1);
      g.fillCircle(s.x, s.y, SHARD_RADIUS);
      g.lineStyle(2, 0xffffff, 1);
      g.strokeCircle(s.x, s.y, SHARD_RADIUS);
    }
    const bar = this.bossBar;
    bar.clear();
    for (let i = 0; i < 3; i++) {
      bar.fillStyle(i < boss.hp ? 0x8fe8ff : 0x223344, 1);
      bar.fillRoundedRect(GAME_WIDTH / 2 - 105 + i * 72, 120, 66, 20, 6);
    }
  }

  drawCanyonTiles() {
    const g = this.dynGfx;
    g.clear();
    for (const b of this.belts) {
      const dir = this.level.tiles[b.row][b.col] === TileKind.BELT_RIGHT ? 1 : -1;
      drawBelt(g, b.col * TILE, b.row * TILE, dir, this.clock * 40);
    }
    this.drawSwingTiles(g);
    this.drawJungleTiles(g);
    // (In the toy box, crumbling rocks are flimsy cardboard boxes.)
    const crumble = this.themeName === 'toys' ? drawCardboard : drawCrumble;
    for (const c of this.canyon.crumbles) {
      const x = c.col * TILE;
      const y = c.row * TILE;
      if (c.state === 'solid') {
        crumble(g, x, y);
      } else if (c.state === 'shaking') {
        crumble(g, x, y, 2 + (3 - c.timer) * 2);
      } else if (c.timer < 1) {
        // Fading back in just before it grows back.
        crumble(g, x, y, 0, 0.35 * (1 - c.timer));
      }
    }
    this.canyon.boxes.forEach((b, i) => {
      if (b.eaten) {
        return;
      }
      if (this.tongue.carrying === i) {
        drawBox(g, this.tongue.tip.x - 15, this.tongue.tip.y - 15, 30);
      } else {
        drawBox(g, b.col * TILE, b.row * TILE);
      }
    });
    // Cracks in the ceiling that drop boulders, with dust falling as a warning.
    for (const s of this.canyon.spawners) {
      const x = s.col * TILE;
      const y = s.row * TILE;
      g.lineStyle(4, 0x3a1a0a, 1);
      g.lineBetween(x + 12, y + TILE, x + 22, y + TILE - 16);
      g.lineBetween(x + 22, y + TILE - 16, x + 30, y + TILE - 4);
      g.lineBetween(x + 30, y + TILE - 4, x + 38, y + TILE - 14);
      if (this.canyon.isWarning(s)) {
        g.fillStyle(0xd9b08c, 0.9);
        for (let i = 0; i < 6; i++) {
          const fall = ((this.clock * 120 + i * 37) % 90) + 4;
          g.fillCircle(x + 10 + ((i * 13) % 30), y + TILE + fall, 2.5);
        }
      }
    }
  }

  drawCannons(g) {
    this.warehouse.cannons.forEach((c, i) => {
      const inside = this.warehouse.inCannon === i;
      // Dotted line showing where you'll fly.
      if (inside) {
        if (!this.aimPath || this.aimPath.angle !== c.angle) {
          const shot = simulateShot(this.level, c, c.angle, 1.6);
          this.aimPath = { angle: c.angle, path: shot ? shot.path : this.previewPath(c) };
        }
        g.fillStyle(0xffffff, 0.8);
        this.aimPath.path.forEach((p, k) => {
          if (k % 4 === 0) {
            g.fillCircle(p.x, p.y, 3.5);
          }
        });
      }
      const cos = Math.cos(c.angle);
      const sin = Math.sin(c.angle);
      // Barrel
      g.lineStyle(26, 0x30343a, 1);
      g.lineBetween(c.x, c.y, c.x + cos * 34, c.y + sin * 34);
      g.lineStyle(18, 0x5a616b, 1);
      g.lineBetween(c.x, c.y, c.x + cos * 32, c.y + sin * 32);
      if (inside) {
        g.fillStyle(0x55e05a, 0.9);
        g.fillCircle(c.x + cos * 30, c.y + sin * 30, 9);
      }
      // Base
      g.fillStyle(0x7a3b2a, 1);
      g.fillCircle(c.x, c.y + 6, 16);
      g.fillStyle(0x30343a, 1);
      g.fillCircle(c.x, c.y + 6, 7);
    });
  }

  /** Where a shot would go even if it doesn't land anywhere safe. */
  previewPath(c) {
    const path = [];
    let x = c.x;
    let y = c.y;
    const vx = Math.cos(c.angle) * 1050;
    let vy = Math.sin(c.angle) * 1050;
    for (let k = 0; k < 60; k++) {
      vy += 1500 / 60;
      x += vx / 60;
      y += vy / 60;
      path.push({ x, y });
    }
    return path;
  }

  drawClaws(g) {
    for (const claw of this.warehouse.claws) {
      const railY = (claw.row + 1) * TILE;
      // Track along the ceiling
      g.lineStyle(6, 0x3a3a40, 1);
      g.lineBetween(
        (claw.from + 0.5) * TILE - 20,
        railY + 3,
        (claw.to + 0.5) * TILE + 20,
        railY + 3
      );
      // The base: green for nice claws, red for mean ones. Look closely!
      g.fillStyle(claw.nice ? 0x33cc55 : 0xdd3333, 1);
      g.fillRoundedRect(claw.x - 12, railY, 24, 10, 3);
      g.lineStyle(3, 0x777777, 1);
      g.lineBetween(claw.x, railY + 10, claw.x, claw.y - 10);
      g.fillStyle(0x8c96a3, 1);
      g.fillRect(claw.x - 14, claw.y - 12, 28, 10);
      const open = claw.state === 'carry' ? 4 : 12;
      g.lineStyle(5, 0x8c96a3, 1);
      g.lineBetween(claw.x - 10, claw.y - 2, claw.x - 10 - open, claw.y + 14);
      g.lineBetween(claw.x - 10 - open, claw.y + 14, claw.x - 4, claw.y + CLAW_RADIUS - 2);
      g.lineBetween(claw.x + 10, claw.y - 2, claw.x + 10 + open, claw.y + 14);
      g.lineBetween(claw.x + 10 + open, claw.y + 14, claw.x + 4, claw.y + CLAW_RADIUS - 2);
    }
  }

  drawBombBlasts(g, dt) {
    for (const b of this.bombBlasts) {
      b.age += dt;
      const k = b.age / 0.5;
      g.fillStyle(0xffd040, Math.max(0, 1 - k));
      g.fillCircle(b.x, b.y, 50 * (0.4 + k * 0.6));
      g.fillStyle(0xff5000, Math.max(0, (1 - k) * 0.8));
      g.fillCircle(b.x, b.y, 50 * (0.2 + k * 0.5));
    }
    this.bombBlasts = this.bombBlasts.filter(b => b.age < 0.5);
  }

  drawGates(g) {
    const level = this.level;
    const blocks = (col, row) => {
      const kind = level.tiles[row] && level.tiles[row][col];
      return kind !== undefined && kind !== 0;
    };
    const isGate = (col, row) =>
      this.canyon.gates.some(o => o.col === col && o.row === row && !o.open);
    for (const gate of this.canyon.gates) {
      if (gate.open) {
        continue;
      }
      const cx = (gate.col + 0.5) * TILE;
      const cy = (gate.row + 0.5) * TILE;
      // Gates run up-and-down unless they're part of a sideways line.
      const vertical =
        isGate(gate.col, gate.row - 1) ||
        isGate(gate.col, gate.row + 1) ||
        blocks(gate.col, gate.row - 1) ||
        blocks(gate.col, gate.row + 1);
      const half = TILE / 2;
      const [x1, y1, x2, y2] = vertical
        ? [cx, cy - half, cx, cy + half]
        : [cx - half, cy, cx + half, cy];
      const color = KEY_TINTS[gate.color];
      const flicker = 0.75 + Math.random() * 0.25;
      g.lineStyle(18, color, 0.25 * flicker);
      g.lineBetween(x1, y1, x2, y2);
      g.lineStyle(7, color, flicker);
      g.lineBetween(x1, y1, x2, y2);
      g.lineStyle(2, 0xffffff, 0.9);
      g.lineBetween(x1, y1, x2, y2);
    }
  }

  drawTongue(g) {
    if (!this.tongue.active) {
      return;
    }
    const head = this.slime.ends[this.slime.lead];
    const tip = this.tongue.tip;
    g.lineStyle(10, 0xd94a7a, 1);
    g.lineBetween(head.x, head.y + 4, tip.x, tip.y);
    g.lineStyle(5, 0xff8ab5, 1);
    g.lineBetween(head.x, head.y + 4, tip.x, tip.y);
    g.fillStyle(0xff8ab5, 1);
    g.fillCircle(tip.x, tip.y, TONGUE_RADIUS);
  }

  drawBoulders(g) {
    for (const b of this.canyon.boulders) {
      const fade = b.state === 'landed' ? Math.max(0, 1 - b.age / 1.2) : 1;
      g.fillStyle(0x7a5236, fade);
      g.fillCircle(b.x, b.y, BOULDER_RADIUS);
      g.fillStyle(0x5a3a24, fade);
      g.fillCircle(b.x + 7, b.y + 6, 6);
      g.fillCircle(b.x - 8, b.y - 2, 4);
      g.fillStyle(0xb08060, fade);
      g.fillCircle(b.x - 7, b.y - 9, 5);
    }
  }

  drawCarriedKeys(g) {
    const carried = this.canyon.carried;
    if (!carried.length || !['playing', 'won', 'won-wait'].includes(this.status)) {
      return;
    }
    const c = this.slime.center;
    carried.forEach((color, i) => {
      const x = c.x - (carried.length - 1) * 12 + i * 24;
      const y = c.y - 34 + Math.sin(this.clock * 4 + i) * 3;
      g.fillStyle(KEY_TINTS[color], 1);
      g.fillCircle(x - 5, y, 6);
      g.fillRect(x, y - 2, 12, 4);
      g.fillRect(x + 8, y + 2, 3, 4);
    });
  }

  drawWind() {
    const g = this.windGfx;
    g.clear();
    if (!this.def.wind) {
      return;
    }
    for (const s of this.windStreaks) {
      if (s.leaf && this.themeName === 'sky') {
        // Up in the sky the wind blows little wisps of cloud along.
        g.fillStyle(0xffffff, 0.6);
        g.fillEllipse(s.x, s.y, 22, 8);
      } else if (s.leaf) {
        g.fillStyle(0x8a9a3a, 0.9);
        g.fillEllipse(s.x, s.y, 10, 5);
      } else {
        g.lineStyle(2, 0xfff3dd, 0.5);
        g.lineBetween(s.x, s.y, s.x - this.def.wind.dir * 40, s.y);
      }
    }
  }

  drawLasers(g) {
    for (const laser of this.lasers) {
      const state = laserState(laser, this.time_);
      const { from, to } = laser;
      // Red lens on the emitter.
      g.fillStyle(state === 'off' ? 0x661111 : 0xff2222, 1);
      g.fillCircle(from.x - laser.dx * 8, from.y - laser.dy * 8, 7);
      if (state === 'on') {
        const flicker = 0.8 + Math.random() * 0.2;
        g.lineStyle(16, 0xff0000, 0.25 * flicker);
        g.lineBetween(from.x, from.y, to.x, to.y);
        g.lineStyle(6, 0xff3030, flicker);
        g.lineBetween(from.x, from.y, to.x, to.y);
        g.lineStyle(2, 0xffffff, 0.9);
        g.lineBetween(from.x, from.y, to.x, to.y);
      } else if (state === 'warn') {
        g.lineStyle(2, 0xff5050, Math.random() < 0.5 ? 0.5 : 0.15);
        g.lineBetween(from.x, from.y, to.x, to.y);
      }
    }
  }

  /** While dragging, show how far the slime can reach. */
  drawReach(g) {
    const anchor = this.slime.anchor;
    if (!anchor || this.status !== 'playing') {
      return;
    }
    g.lineStyle(3, 0xffffff, 0.25);
    g.strokeCircle(anchor.x, anchor.y, this.slime.reach + END_RADIUS);
  }

  drawChaser(g) {
    if (!this.chaser) {
      return;
    }
    const pos = chaserPosition(this.chaser, this.level, this.time_);
    const cam = this.cameras.main;
    if (this.chaser.kind === 'rise') {
      const lava = this.chaser.fluid === 'lava';
      const bottom = Math.max(this.level.pixelHeight, cam.scrollY + GAME_HEIGHT) + TILE;
      const left = Math.min(0, cam.scrollX);
      const right = Math.max(this.level.pixelWidth, cam.scrollX + GAME_WIDTH);
      g.fillStyle(lava ? 0xff5a00 : 0x2f8fff, lava ? 0.95 : 0.75);
      g.fillRect(left, pos.y, right - left, bottom - pos.y);
      g.fillStyle(lava ? 0xffd040 : 0xbfe6ff, 1);
      for (let x = left; x < right; x += 24) {
        const wave = Math.sin(this.clock * 4 + x * 0.05) * 4;
        g.fillRect(x, pos.y + wave - 3, 24, 6);
      }
    } else if (this.chaser.kind === 'wall') {
      drawFirewall(g, pos, this.level, cam, this.clock);
    } else if (this.chaser.kind === 'bear') {
      drawBear(g, pos, this.level, cam, this.clock);
    } else if (this.chaser.kind === 'collapse') {
      drawCollapse(g, pos, this.level, cam, this.clock);
    } else {
      // A big rolling snowball.
      const angle = (pos.x / pos.radius) % (Math.PI * 2);
      g.fillStyle(0xf4fbff, 1);
      g.fillCircle(pos.x, pos.y, pos.radius);
      g.lineStyle(6, 0xbcd8ea, 1);
      g.strokeCircle(pos.x, pos.y, pos.radius);
      g.fillStyle(0xcfe4f2, 1);
      for (let i = 0; i < 4; i++) {
        const a = angle + (i * Math.PI) / 2;
        g.fillCircle(
          pos.x + Math.cos(a) * pos.radius * 0.55,
          pos.y + Math.sin(a) * pos.radius * 0.55,
          pos.radius * 0.15
        );
      }
    }
  }

  drawBoss(g) {
    const boss = this.boss;
    const r = boss.rect;
    // Warning shadow where the stomp will land.
    if (boss.state === 'stompAim' || boss.state === 'stompDown') {
      g.fillStyle(0x000000, 0.35);
      g.fillEllipse(boss.stompTargetX, boss.homeY - 6, ROBOT_WIDTH * 1.2, 22);
      g.lineStyle(3, 0xff3030, 0.4 + 0.4 * Math.sin(this.clock * 20));
      g.strokeEllipse(boss.stompTargetX, boss.homeY - 6, ROBOT_WIDTH * 1.2, 22);
    }
    if (boss.defeated) {
      // Broken robot pieces.
      g.fillStyle(0x555b66, 1);
      g.fillRect(r.left, r.bottom - 40, ROBOT_WIDTH, 40);
      g.fillStyle(0x333333, 1);
      g.fillCircle(r.left + 30, r.bottom - 50, 18);
      g.fillCircle(r.right - 20, r.bottom - 45, 12);
    } else {
      const flash = boss.hurtTime > 0 && Math.floor(this.clock * 20) % 2 === 0;
      const body = flash ? 0xffffff : 0x8a93a6;
      const dark = flash ? 0xffffff : 0x4d5566;
      // Legs
      g.fillStyle(dark, 1);
      g.fillRect(r.left + 15, r.bottom - 45, 28, 45);
      g.fillRect(r.right - 43, r.bottom - 45, 28, 45);
      // Body
      g.fillStyle(body, 1);
      g.fillRoundedRect(r.left, r.top + 50, ROBOT_WIDTH, ROBOT_HEIGHT - 95, 12);
      // Arms
      g.fillStyle(dark, 1);
      g.fillRect(r.left - 18, r.top + 60, 18, 60);
      g.fillRect(r.right, r.top + 60, 18, 60);
      // Head with a big angry red eye
      g.fillStyle(body, 1);
      g.fillRoundedRect(r.left + 20, r.top, ROBOT_WIDTH - 40, 52, 10);
      g.fillStyle(0x220000, 1);
      g.fillRect(r.left + 30, r.top + 16, ROBOT_WIDTH - 60, 18);
      g.fillStyle(0xff2020, 1);
      const eyeX = Phaser.Math.Clamp(this.slime.center.x, r.left + 40, r.right - 40);
      g.fillCircle(eyeX, r.top + 25, 8);
      // Antenna
      g.lineStyle(4, dark, 1);
      g.lineBetween(boss.x, r.top, boss.x, r.top - 20);
      g.fillStyle(0xff4040, 1);
      g.fillCircle(boss.x, r.top - 22, 6);
      // Lava-orange chest light shows its phase.
      g.fillStyle([0, 0x40ff60, 0xffc030, 0xff3030][boss.phase], 1);
      g.fillCircle(boss.x, r.top + 95, 12);
      if (boss.shieldOn) {
        g.fillStyle(0x40c0ff, 0.25);
        g.fillCircle(boss.x, r.top + ROBOT_HEIGHT / 2, ROBOT_HEIGHT * 0.7);
        g.lineStyle(5, 0x80e0ff, 0.9);
        g.strokeCircle(boss.x, r.top + ROBOT_HEIGHT / 2, ROBOT_HEIGHT * 0.7);
      }
    }

    // Explosions
    for (const e of boss.explosions) {
      const k = e.age / 0.5;
      g.fillStyle(0xffd040, 1 - k);
      g.fillCircle(e.x, e.y, EXPLOSION_RADIUS * (0.4 + k * 0.6));
      g.fillStyle(0xff5000, (1 - k) * 0.8);
      g.fillCircle(e.x, e.y, EXPLOSION_RADIUS * (0.2 + k * 0.5));
    }

    // Health bar
    const bar = this.bossBar;
    bar.clear();
    for (let i = 0; i < 3; i++) {
      bar.fillStyle(i < boss.hp ? 0xff4040 : 0x442222, 1);
      bar.fillRoundedRect(GAME_WIDTH / 2 - 105 + i * 72, 120, 66, 20, 6);
    }
  }

  drawBombs() {
    const live = new Set();
    for (const bomb of this.boss.bombs) {
      live.add(bomb);
      let sprite = this.bombSprites.get(bomb);
      if (!sprite) {
        sprite = this.add.image(bomb.x, bomb.y, 'bomb').setDepth(9);
        this.bombSprites.set(bomb, sprite);
      }
      sprite.setPosition(bomb.x, bomb.y - 4);
      // Blink red faster as the fuse runs out.
      const rate = 4 + (1 - bomb.fuse / BOMB_FUSE) * 16;
      sprite.setTint(Math.sin(this.clock * rate) > 0.3 ? 0xff6060 : 0xffffff);
    }
    for (const [bomb, sprite] of this.bombSprites) {
      if (!live.has(bomb)) {
        sprite.destroy();
        this.bombSprites.delete(bomb);
      }
    }
  }
}
