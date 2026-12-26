import * as THREE from 'three';

export type CookingRecipeId =
  | 'kerala_chai'
  | 'pazham_pori'
  | 'parippu_vada'
  | 'mutta_puffs'
  | 'veg_sandwich';

export type CookingActionKind = 'collect' | 'chop' | 'mix' | 'heat' | 'cook' | 'plate' | 'serve';

export interface CookingStepDef {
  id: string;
  label: string;
  instruction: string;
  actionKind: CookingActionKind;
  cameraFocus: 'overview' | 'prep' | 'stove' | 'serve';
  requiredTaps?: number;
  idealHeat?: 'low' | 'medium' | 'high';
  cookSeconds?: number;
}

export interface CookingRecipeDef {
  id: CookingRecipeId;
  name: string;
  category: 'Tea & Beverages' | 'Kerala Snacks' | 'Cafe Snacks';
  icon: string;
  ingredients: string[];
  utensils: string[];
  description: string;
  dishColor: number;
  steps: CookingStepDef[];
}

export const COOKING_RECIPES: CookingRecipeDef[] = [
  {
    id: 'kerala_chai',
    name: 'Kerala Chai',
    category: 'Tea & Beverages',
    icon: '☕',
    ingredients: ['Water', 'Tea Powder', 'Crushed Ginger', 'Cardamom', 'Milk', 'Sugar'],
    utensils: ['Saucepan', 'Gas Stove', 'Strainer', 'Tea Glass'],
    description: 'Aromatic spiced Kerala tea brewed with crushed ginger, cardamom, milk and sugar.',
    dishColor: 0xb86f34,
    steps: [
      { id: 'vessel', label: 'Place Saucepan & Water', instruction: 'Place the steel saucepan on the stove and pour fresh water.', actionKind: 'collect', cameraFocus: 'stove', requiredTaps: 1 },
      { id: 'tea_spices', label: 'Add Tea & Spices', instruction: 'Add Kerala tea powder, crushed ginger and cardamom pods.', actionKind: 'mix', cameraFocus: 'prep', requiredTaps: 3 },
      { id: 'boil_brew', label: 'Boil & Brew on Medium Heat', instruction: 'Set heat to MEDIUM and brew until rich amber aroma rises.', actionKind: 'cook', cameraFocus: 'stove', idealHeat: 'medium', cookSeconds: 4.5 },
      { id: 'milk_sugar', label: 'Pour Milk & Sugar + Stir', instruction: 'Pour fresh milk & sugar, then stir smoothly as it foams.', actionKind: 'mix', cameraFocus: 'stove', requiredTaps: 3 },
      { id: 'strain_pour', label: 'Strain into Tea Glass', instruction: 'Turn off stove, strain tea leaves and pour into a warm glass.', actionKind: 'plate', cameraFocus: 'serve', requiredTaps: 2 },
      { id: 'serve_chai', label: 'Serve Hot Kerala Chai', instruction: 'Carry the tray and serve to your waiting cafe guest or companion!', actionKind: 'serve', cameraFocus: 'serve', requiredTaps: 1 },
    ],
  },
  {
    id: 'pazham_pori',
    name: 'Pazham Pori',
    category: 'Kerala Snacks',
    icon: '🍌',
    ingredients: ['Ripe Nendran Banana', 'Maida Flour', 'Turmeric', 'Sugar', 'Pinch of Salt', 'Coconut Oil'],
    utensils: ['Cutting Board', 'Knife', 'Mixing Bowl', 'Deep Kadai', 'Slotted Spoon'],
    description: 'Golden crispy Kerala ripe banana fritters dipped in turmeric-kissed batter.',
    dishColor: 0xe6a122,
    steps: [
      { id: 'peel_slice', label: 'Peel & Slice Banana', instruction: 'Peel the ripe Nendran banana and slice lengthwise on the cutting board.', actionKind: 'chop', cameraFocus: 'prep', requiredTaps: 4 },
      { id: 'mix_batter', label: 'Whisk Golden Batter', instruction: 'Combine maida, turmeric, sugar & water in the bowl and whisk smooth.', actionKind: 'mix', cameraFocus: 'prep', requiredTaps: 4 },
      { id: 'dip_fry', label: 'Deep Fry in Kadai', instruction: 'Set kadai heat to HIGH and fry dipped slices until golden crisp!', actionKind: 'cook', cameraFocus: 'stove', idealHeat: 'high', cookSeconds: 5.0 },
      { id: 'plate_fritters', label: 'Drain & Plate Fritters', instruction: 'Lift crispy Pazham Pori with the slotted spoon onto a serving plate.', actionKind: 'plate', cameraFocus: 'serve', requiredTaps: 2 },
      { id: 'serve_pazham', label: 'Serve Pazham Pori', instruction: 'Serve hot golden Pazham Pori at the cafe counter!', actionKind: 'serve', cameraFocus: 'serve', requiredTaps: 1 },
    ],
  },
  {
    id: 'parippu_vada',
    name: 'Parippu Vada',
    category: 'Kerala Snacks',
    icon: '🫓',
    ingredients: ['Chana Dal', 'Shallots', 'Green Chilli', 'Ginger', 'Curry Leaves', 'Coconut Oil'],
    utensils: ['Cutting Board', 'Knife', 'Mixing Bowl', 'Deep Kadai'],
    description: 'Crunchy traditional Kerala lentil fritters spiced with shallots, ginger and curry leaves.',
    dishColor: 0xb8661e,
    steps: [
      { id: 'chop_aromatics', label: 'Chop Shallots & Chillies', instruction: 'Finely chop shallots, green chillies, ginger and fresh curry leaves.', actionKind: 'chop', cameraFocus: 'prep', requiredTaps: 4 },
      { id: 'mix_dal', label: 'Mix & Shape Vada Patties', instruction: 'Fold chopped aromatics into coarse dal paste and shape round patties.', actionKind: 'mix', cameraFocus: 'prep', requiredTaps: 4 },
      { id: 'fry_vada', label: 'Fry to Golden Crisp', instruction: 'Set heat to MEDIUM and fry Parippu Vadas until crunchy amber.', actionKind: 'cook', cameraFocus: 'stove', idealHeat: 'medium', cookSeconds: 5.0 },
      { id: 'plate_vada', label: 'Plate with Chutney', instruction: 'Drain oil and arrange warm Parippu Vadas on a Kerala steel plate.', actionKind: 'plate', cameraFocus: 'serve', requiredTaps: 2 },
      { id: 'serve_vada', label: 'Serve Parippu Vada', instruction: 'Deliver the fresh crispy Parippu Vadas to the table!', actionKind: 'serve', cameraFocus: 'serve', requiredTaps: 1 },
    ],
  },
  {
    id: 'mutta_puffs',
    name: 'Mutta Puffs',
    category: 'Kerala Snacks',
    icon: '🥐',
    ingredients: ['Boiled Egg', 'Onion', 'Tomato', 'Garam Masala', 'Chilli Powder', 'Puff Pastry'],
    utensils: ['Cutting Board', 'Frying Pan', 'Cafe Oven', 'Serving Tray'],
    description: 'Flaky Kerala bakery egg puffs stuffed with spicy caramelized onion-tomato masala.',
    dishColor: 0xd99b38,
    steps: [
      { id: 'chop_masala', label: 'Slice Onions, Tomatoes & Egg', instruction: 'Slice onions, tomatoes and halve the boiled egg cleanly.', actionKind: 'chop', cameraFocus: 'prep', requiredTaps: 4 },
      { id: 'saute_masala', label: 'Saute Kerala Masala', instruction: 'Set heat to MEDIUM and saute spiced onion-tomato masala in the pan.', actionKind: 'cook', cameraFocus: 'stove', idealHeat: 'medium', cookSeconds: 4.0 },
      { id: 'fold_pastry', label: 'Stuff & Fold Puff Pastry', instruction: 'Place masala & egg half inside pastry square and seal edges neatly.', actionKind: 'mix', cameraFocus: 'prep', requiredTaps: 3 },
      { id: 'bake_puff', label: 'Bake Until Flaky Gold', instruction: 'Set oven heat to HIGH and bake until puffed and golden brown.', actionKind: 'cook', cameraFocus: 'stove', idealHeat: 'high', cookSeconds: 4.5 },
      { id: 'serve_puff', label: 'Plate & Serve Mutta Puffs', instruction: 'Place the warm flaky Mutta Puffs on a tray and serve!', actionKind: 'serve', cameraFocus: 'serve', requiredTaps: 1 },
    ],
  },
  {
    id: 'veg_sandwich',
    name: 'Veg Cheese Sandwich',
    category: 'Cafe Snacks',
    icon: '🥪',
    ingredients: ['Bread Slices', 'Tomato', 'Cucumber', 'Capsicum', 'Butter', 'Cheese Slice'],
    utensils: ['Cutting Board', 'Knife', 'Grill Pan', 'Ceramic Plate'],
    description: 'Crispy butter-toasted cafe vegetable sandwich layered with fresh veggies and melted cheese.',
    dishColor: 0xe3b868,
    steps: [
      { id: 'slice_veg', label: 'Slice Fresh Vegetables', instruction: 'Slice tomato, cucumber and capsicum thinly on the cutting board.', actionKind: 'chop', cameraFocus: 'prep', requiredTaps: 4 },
      { id: 'layer_bread', label: 'Butter & Layer Sandwich', instruction: 'Spread butter, stack sliced veggies & cheese between bread slices.', actionKind: 'mix', cameraFocus: 'prep', requiredTaps: 3 },
      { id: 'toast_pan', label: 'Grill on Low-Medium Heat', instruction: 'Set heat to LOW and toast until golden crust & melted cheese.', actionKind: 'cook', cameraFocus: 'stove', idealHeat: 'low', cookSeconds: 4.0 },
      { id: 'cut_plate', label: 'Slice Diagonally & Plate', instruction: 'Cut the toasted sandwich into halves and plate with ketchup.', actionKind: 'plate', cameraFocus: 'serve', requiredTaps: 2 },
      { id: 'serve_sand', label: 'Serve Cafe Sandwich', instruction: 'Serve the hot toasted Veg Cheese Sandwich to your guest!', actionKind: 'serve', cameraFocus: 'serve', requiredTaps: 1 },
    ],
  },
];

const CUSTOMER_ORDERS: Array<{ guest: string; recipeId: CookingRecipeId; quote: string }> = [
  { guest: 'Aswin', recipeId: 'kerala_chai', quote: 'A hot cup of spiced Kerala Chai would be amazing right now, Sishna!' },
  { guest: 'Sahishna', recipeId: 'pazham_pori', quote: 'Chechi! Can you make crispy golden Pazham Pori for me?' },
  { guest: 'Cafe Guest', recipeId: 'parippu_vada', quote: 'Evening rain calls for fresh crunchy Parippu Vada!' },
  { guest: 'College Friend', recipeId: 'mutta_puffs', quote: 'Nothing beats hot flaky Kerala Mutta Puffs from Hugga Mug!' },
  { guest: 'Evening Visitor', recipeId: 'veg_sandwich', quote: 'One toasted Veg Cheese Sandwich please!' },
];

export interface CookingGameHandle {
  group: THREE.Group;
  isActive(): boolean;
  enter(camera: THREE.PerspectiveCamera, onExit: () => void, onXp?: (xp: number, reason: string) => void): void;
  exit(): void;
  update(dt: number, elapsed: number, camera: THREE.PerspectiveCamera): void;
  getDebugState(): Record<string, unknown>;
  dispose(): void;
}

export function createHuggaMugCookingGame(): CookingGameHandle {
  const group = new THREE.Group();
  group.name = 'HuggaMugCookingGame3D';
  group.visible = false;
  // Place in an isolated world offset so it never collides visually with the cafe courtyard
  const ORIGIN = new THREE.Vector3(600, 0, 600);
  group.position.copy(ORIGIN);

  // ==================== BUILD DETAILED 3D CAFE KITCHEN ====================
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.72 });
  const tileMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb6, roughness: 0.45 });
  const counterTopMat = new THREE.MeshStandardMaterial({ color: 0x2a2d34, roughness: 0.28, metalness: 0.18 });
  const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x6b3f22, roughness: 0.58 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcfd6de, roughness: 0.24, metalness: 0.85 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb8844c, roughness: 0.62 });
  const darkIronMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.55, metalness: 0.65 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0x2ea8ff,
    emissive: 0x1e88ff,
    emissiveIntensity: 0,
    transparent: true,
    opacity: 0.85,
  });

  // Floor & walls
  const floor = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.2, 7.6), tileMat);
  floor.position.set(0, -0.1, 0);
  floor.receiveShadow = true;
  group.add(floor);

  const backWall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.0, 0.25), wallMat);
  backWall.position.set(0, 2.0, -3.6);
  group.add(backWall);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.0, 7.6), wallMat);
  leftWall.position.set(-4.7, 2.0, 0);
  group.add(leftWall);

  // Warm kitchen overhead pendant lights
  const kitchenLight = new THREE.PointLight(0xffe6bd, 3.6, 16);
  kitchenLight.position.set(0, 3.4, -0.8);
  group.add(kitchenLight);
  const counterFill = new THREE.PointLight(0xffd9a0, 2.2, 12);
  counterFill.position.set(2.4, 2.6, 0.6);
  group.add(counterFill);

  // Main L-shaped kitchen counter
  const mainCab = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.92, 1.05), cabinetMat);
  mainCab.position.set(0, 0.46, -2.75);
  group.add(mainCab);
  const mainTop = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.08, 1.12), counterTopMat);
  mainTop.position.set(0, 0.96, -2.75);
  group.add(mainTop);

  // Serving counter island in foreground right
  const serveCab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.92, 0.92), cabinetMat);
  serveCab.position.set(2.3, 0.46, -0.2);
  group.add(serveCab);
  const serveTop = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.08, 0.98), woodMat);
  serveTop.position.set(2.3, 0.96, -0.2);
  group.add(serveTop);

  // Refrigerator on left
  const fridgeBody = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.15, 0.92), steelMat);
  fridgeBody.position.set(-3.85, 1.08, -2.75);
  group.add(fridgeBody);
  const fridgeDoorPivot = new THREE.Group();
  fridgeDoorPivot.position.set(-3.32, 1.1, -2.28);
  const fridgeDoor = new THREE.Mesh(new THREE.BoxGeometry(1.02, 2.05, 0.06), steelMat);
  fridgeDoor.position.set(-0.51, 0, 0);
  fridgeDoorPivot.add(fridgeDoor);
  group.add(fridgeDoorPivot);

  // Sink & water tap on far right of back counter
  const sinkBasin = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 0.62), steelMat);
  sinkBasin.position.set(2.35, 0.98, -2.75);
  group.add(sinkBasin);
  const tapNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 10), steelMat);
  tapNeck.position.set(2.35, 1.18, -3.02);
  group.add(tapNeck);

  // Prep Station (Left-Center: Cutting Board, Knife, Mixing Bowl, Spice Jars)
  const cuttingBoard = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.04, 0.46), woodMat);
  cuttingBoard.position.set(-1.65, 1.02, -2.68);
  group.add(cuttingBoard);

  const knifeGroup = new THREE.Group();
  knifeGroup.position.set(-1.42, 1.08, -2.68);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.01, 0.06), steelMat);
  blade.position.set(-0.1, 0, 0);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.04), darkIronMat);
  handle.position.set(0.08, 0, 0);
  knifeGroup.add(blade, handle);
  group.add(knifeGroup);

  const prepFoodMat = new THREE.MeshStandardMaterial({ color: 0xe6c235, roughness: 0.55 });
  const prepFoodGroup = new THREE.Group();
  prepFoodGroup.position.set(-1.68, 1.07, -2.68);
  for (let i = 0; i < 4; i++) {
    const piece = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.09), prepFoodMat);
    piece.position.set((i - 1.5) * 0.10, 0, 0);
    prepFoodGroup.add(piece);
  }
  group.add(prepFoodGroup);

  const mixingBowl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.14, 0.18, 18, 1, false),
    steelMat
  );
  mixingBowl.position.set(-0.88, 1.09, -2.72);
  group.add(mixingBowl);
  const batterMat = new THREE.MeshStandardMaterial({ color: 0xf4d58d, roughness: 0.4 });
  const batterDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 16), batterMat);
  batterDisc.position.set(-0.88, 1.15, -2.72);
  group.add(batterDisc);

  // Gas Stove Station (Center-Right: 2-burner gas stove, saucepan/kettle, deep frying kadai)
  const stoveBody = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 0.72), darkIronMat);
  stoveBody.position.set(0.45, 1.06, -2.74);
  group.add(stoveBody);

  const burnerFlame = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.025, 8, 18), flameMat);
  burnerFlame.rotation.x = Math.PI / 2;
  burnerFlame.position.set(0.45, 1.14, -2.74);
  group.add(burnerFlame);

  const kadaiGroup = new THREE.Group();
  kadaiGroup.position.set(0.45, 1.24, -2.74);
  const kadaiBody = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.17, 0.18, 20), darkIronMat);
  const cookLiquidMat = new THREE.MeshStandardMaterial({ color: 0xd9a84e, roughness: 0.25, metalness: 0.1 });
  const cookLiquid = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 18), cookLiquidMat);
  cookLiquid.position.y = 0.05;
  kadaiGroup.add(kadaiBody, cookLiquid);
  group.add(kadaiGroup);

  // Steam puffs over stove
  const steamMat = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.0, roughness: 1.0 });
  const steamPuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.07 + (i % 3) * 0.02, 10, 8), steamMat);
    puff.position.set(0.45 + Math.sin(i * 1.4) * 0.12, 1.38 + i * 0.12, -2.74 + Math.cos(i) * 0.08);
    group.add(puff);
    steamPuffs.push(puff);
  }

  // Serving Tray & Plated Dish on serving island
  const trayMesh = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.03, 0.44), woodMat);
  trayMesh.position.set(2.3, 1.02, -0.2);
  group.add(trayMesh);
  const plateMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.03, 18), new THREE.MeshStandardMaterial({ color: 0xf8f9fa, roughness: 0.2 }));
  plateMesh.position.set(2.18, 1.05, -0.2);
  group.add(plateMesh);
  const cupMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.13, 14), new THREE.MeshStandardMaterial({ color: 0xfff4e0, roughness: 0.22 }));
  cupMesh.position.set(2.48, 1.09, -0.2);
  group.add(cupMesh);
  const servedFoodMat = new THREE.MeshStandardMaterial({ color: 0xd99b38, roughness: 0.45 });
  const servedFoodMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), servedFoodMat);
  servedFoodMesh.scale.set(1.2, 0.55, 1.0);
  servedFoodMesh.position.set(2.18, 1.09, -0.2);
  servedFoodMesh.visible = false;
  group.add(servedFoodMesh);

  // Upper shelves with colorful spice jars
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.06, 0.36), woodMat);
  shelf.position.set(-0.4, 2.08, -3.35);
  group.add(shelf);
  const spiceColors = [0xd99c1e, 0xc42c1a, 0x2d6b2e, 0x6e3a18, 0xe8d08e, 0x8c2a1a];
  for (let i = 0; i < spiceColors.length; i++) {
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: spiceColors[i], roughness: 0.35 })
    );
    jar.position.set(-2.1 + i * 0.36, 2.20, -3.32);
    group.add(jar);
  }

  // ==================== RUNTIME STATE ====================
  let active = false;
  let exitCb: (() => void) | null = null;
  let xpCb: ((xp: number, reason: string) => void) | undefined;
  let uiRoot: HTMLDivElement | null = null;

  let selectedRecipe: CookingRecipeDef | null = null;
  let stepIndex = 0;
  let stepTapCount = 0;
  let heatLevel: 'low' | 'medium' | 'high' = 'medium';
  let cookProgress = 0; // 0..1.35 (0.85..1.10 is perfect golden sweet spot)
  let cookingActive = false;
  let accuracyAccum = 100;
  let totalScore = 0;
  let dishesCompleted = 0;
  let completedRecipeIds = new Set<CookingRecipeId>();
  let orderIndex = 0;
  let lastRating: string | null = null;
  let statusBanner = 'Choose a Kerala recipe or fulfill the active cafe order!';
  let cameraMode: 'overview' | 'prep' | 'stove' | 'serve' = 'overview';
  let knifeAnimTimer = 0;

  const CAM_PRESETS: Record<'overview' | 'prep' | 'stove' | 'serve', { pos: THREE.Vector3; look: THREE.Vector3 }> = {
    overview: { pos: new THREE.Vector3(0.4, 2.65, 2.35), look: new THREE.Vector3(0.1, 1.15, -2.2) },
    prep: { pos: new THREE.Vector3(-1.25, 2.05, -0.95), look: new THREE.Vector3(-1.35, 1.05, -2.7) },
    stove: { pos: new THREE.Vector3(0.55, 2.02, -0.95), look: new THREE.Vector3(0.45, 1.16, -2.74) },
    serve: { pos: new THREE.Vector3(1.15, 2.05, 1.55), look: new THREE.Vector3(2.3, 1.05, -0.2) },
  };
  const camCurPos = new THREE.Vector3();
  const camCurLook = new THREE.Vector3();

  const ensureUiRoot = (): HTMLDivElement => {
    if (uiRoot && document.body.contains(uiRoot)) return uiRoot;
    const el = document.createElement('div');
    el.id = 'huggamug-cooking-game-ui';
    el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:72;font-family:system-ui,-apple-system,sans-serif;';
    document.body.appendChild(el);
    uiRoot = el;
    return el;
  };

  const startRecipe = (recipeId: CookingRecipeId) => {
    const rec = COOKING_RECIPES.find((r) => r.id === recipeId);
    if (!rec) return;
    selectedRecipe = rec;
    stepIndex = 0;
    stepTapCount = 0;
    heatLevel = 'medium';
    cookProgress = 0;
    cookingActive = false;
    accuracyAccum = 100;
    lastRating = null;
    servedFoodMesh.visible = false;
    servedFoodMat.color.setHex(rec.dishColor);
    prepFoodMat.color.setHex(rec.dishColor);
    cameraMode = rec.steps[0].cameraFocus;
    statusBanner = `Started ${rec.name} — follow each step carefully!`;
    renderUI();
  };

  const finishCurrentStep = () => {
    if (!selectedRecipe) return;
    const curStep = selectedRecipe.steps[stepIndex];
    if (curStep.actionKind === 'plate' || curStep.actionKind === 'serve') {
      servedFoodMesh.visible = true;
    }
    stepIndex += 1;
    stepTapCount = 0;
    cookProgress = 0;
    cookingActive = false;

    if (stepIndex >= selectedRecipe.steps.length) {
      const rating =
        accuracyAccum >= 92 ? 'Excellent' : accuracyAccum >= 78 ? 'Very Good' : accuracyAccum >= 62 ? 'Good' : 'Needs Improvement';
      const pts = Math.round(accuracyAccum * 2.5);
      totalScore += pts;
      dishesCompleted += 1;
      completedRecipeIds.add(selectedRecipe.id);
      lastRating = `${rating} (+${pts} pts)`;
      const activeOrder = CUSTOMER_ORDERS[orderIndex % CUSTOMER_ORDERS.length];
      const orderBonus = activeOrder.recipeId === selectedRecipe.id ? 60 : 0;
      if (orderBonus > 0) {
        totalScore += orderBonus;
        orderIndex += 1;
      }
      statusBanner = `🎉 Served ${selectedRecipe.name}! Rating: ${rating}${orderBonus ? ` · Order Bonus +${orderBonus}!` : ''}`;
      xpCb?.(35, `Cooked ${selectedRecipe.name} (${rating})`);
      selectedRecipe = null;
      cameraMode = 'serve';
    } else {
      cameraMode = selectedRecipe.steps[stepIndex].cameraFocus;
      statusBanner = `Step ${stepIndex + 1}/${selectedRecipe.steps.length}: ${selectedRecipe.steps[stepIndex].label}`;
    }
    renderUI();
  };

  const performStepAction = () => {
    if (!selectedRecipe) return;
    const step = selectedRecipe.steps[stepIndex];
    if (!step) return;

    if (step.actionKind === 'cook') {
      if (!cookingActive) {
        cookingActive = true;
        statusBanner = `🔥 Cooking on ${heatLevel.toUpperCase()} heat — stop inside the Golden Zone (85%–110%)!`;
        renderUI();
      } else {
        // Player stops cooking & checks timing + heat accuracy
        const heatMatch = !step.idealHeat || step.idealHeat === heatLevel;
        if (!heatMatch) accuracyAccum = Math.max(45, accuracyAccum - 14);
        if (cookProgress < 0.72) {
          accuracyAccum = Math.max(45, accuracyAccum - 18);
          statusBanner = '⚠️ Slightly undercooked — continuing to next step!';
        } else if (cookProgress > 1.15) {
          accuracyAccum = Math.max(45, accuracyAccum - 20);
          statusBanner = '🔥 Slightly overcooked — watch the heat next time!';
        } else {
          statusBanner = '✨ Perfect golden timing!';
        }
        finishCurrentStep();
      }
      return;
    }

    knifeAnimTimer = 0.25;
    stepTapCount += 1;
    const req = step.requiredTaps ?? 2;
    if (stepTapCount >= req) {
      finishCurrentStep();
    } else {
      statusBanner = `${step.label}: ${stepTapCount}/${req} done…`;
      renderUI();
    }
  };

  const renderUI = () => {
    const root = ensureUiRoot();
    if (!active) {
      root.innerHTML = '';
      return;
    }
    const order = CUSTOMER_ORDERS[orderIndex % CUSTOMER_ORDERS.length];
    const orderRec = COOKING_RECIPES.find((r) => r.id === order.recipeId)!;
    const curStep = selectedRecipe ? selectedRecipe.steps[stepIndex] : null;

    const recipeCardsHtml = COOKING_RECIPES.map((r) => {
      const isOrder = r.id === order.recipeId;
      const done = completedRecipeIds.has(r.id);
      return `
        <button class="interactive" data-cook-recipe="${r.id}" style="text-align:left;padding:10px 12px;border-radius:14px;border:1.5px solid ${isOrder ? '#f6d27a' : 'rgba(255,255,255,0.16)'};background:${isOrder ? 'rgba(232,148,54,0.22)' : 'rgba(255,255,255,0.06)'};color:#fff;cursor:pointer;display:flex;flex-direction:column;gap:4px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
            <span style="font-size:14px;font-weight:800;">${r.icon} ${r.name}</span>
            <span style="font-size:10px;font-weight:800;padding:2px 7px;border-radius:999px;background:${isOrder ? '#f6d27a' : done ? '#2ea86e' : 'rgba(255,255,255,0.14)'};color:${isOrder ? '#1c1206' : '#fff'};">${isOrder ? 'ORDER' : done ? '✓ DONE' : r.category}</span>
          </div>
          <div style="font-size:11px;color:#dbe4ff;line-height:1.35;">${r.ingredients.slice(0, 4).join(' · ')}</div>
        </button>
      `;
    }).join('');

    const activePanelHtml = selectedRecipe && curStep
      ? `
        <div style="padding:14px;border-radius:18px;background:rgba(16,18,36,0.92);border:1.5px solid rgba(246,210,122,0.65);backdrop-filter:blur(10px);color:#fff;pointer-events:auto;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
            <div>
              <div style="font-size:11px;font-weight:800;color:#f6d27a;letter-spacing:0.08em;">${selectedRecipe.icon} ${selectedRecipe.name.toUpperCase()} · STEP ${stepIndex + 1}/${selectedRecipe.steps.length}</div>
              <div style="font-size:16px;font-weight:800;">${curStep.label}</div>
            </div>
            <button class="interactive" id="cook-cancel-recipe" style="padding:6px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.24);background:rgba(255,255,255,0.1);color:#fff;font-size:11px;font-weight:700;cursor:pointer;">Change Recipe</button>
          </div>
          <div style="font-size:12.5px;color:#dbe4ff;margin-bottom:10px;">${curStep.instruction}</div>
          ${
            curStep.actionKind === 'cook'
              ? `
                <div style="display:flex;align-items:center;gap:6px;margin-bottom:10px;">
                  <span style="font-size:11px;font-weight:700;color:#ffd89a;">Heat:</span>
                  ${(['low', 'medium', 'high'] as const)
                    .map(
                      (h) => `<button class="interactive" data-cook-heat="${h}" style="padding:5px 10px;border-radius:8px;border:1px solid ${heatLevel === h ? '#f6d27a' : 'rgba(255,255,255,0.2)'};background:${heatLevel === h ? 'rgba(236,138,44,0.85)' : 'rgba(255,255,255,0.08)'};color:#fff;font-size:11px;font-weight:800;cursor:pointer;">${h.toUpperCase()}</button>`
                    )
                    .join('')}
                  <span style="font-size:11px;color:#9cf5be;margin-left:auto;">Target: ${(curStep.idealHeat ?? 'medium').toUpperCase()}</span>
                </div>
                <div style="height:14px;border-radius:999px;background:rgba(255,255,255,0.12);overflow:hidden;position:relative;margin-bottom:10px;">
                  <div style="position:absolute;left:64%;width:22%;top:0;bottom:0;background:rgba(76,224,132,0.42);border-left:1px solid #9cf5be;border-right:1px solid #9cf5be;"></div>
                  <div id="cook-progress-bar" style="height:100%;width:${Math.min(100, Math.round((cookProgress / 1.3) * 100))}%;background:${cookProgress > 1.15 ? '#ff5555' : cookProgress >= 0.82 ? '#58e88c' : '#f6b83b'};transition:width 0.06s linear;"></div>
                </div>
              `
              : ''
          }
          <button class="interactive" id="cook-do-action" style="width:100%;min-height:46px;border-radius:12px;border:1.5px solid #ffe7a8;background:linear-gradient(135deg,#d96b27,#f0a430);color:#fff;font-size:14px;font-weight:900;cursor:pointer;box-shadow:0 6px 18px rgba(232,126,48,0.4);">
            ${
              curStep.actionKind === 'cook'
                ? cookingActive
                  ? '✅ STOP COOKING & CHECK DONENESS'
                  : '🔥 START BURNER / COOK'
                : curStep.actionKind === 'chop'
                  ? `🔪 CHOP / SLICE (${stepTapCount}/${curStep.requiredTaps ?? 3})`
                  : curStep.actionKind === 'mix'
                    ? `🥣 MIX / STIR (${stepTapCount}/${curStep.requiredTaps ?? 3})`
                    : curStep.actionKind === 'serve'
                      ? '🍽️ SERVE TO GUEST'
                      : `✨ ${curStep.label.toUpperCase()} (${stepTapCount}/${curStep.requiredTaps ?? 1})`
            }
          </button>
        </div>
      `
      : `
        <div style="padding:14px;border-radius:18px;background:rgba(16,18,36,0.92);border:1.5px solid rgba(246,210,122,0.55);backdrop-filter:blur(10px);color:#fff;pointer-events:auto;">
          <div style="font-size:11px;font-weight:800;color:#f6d27a;letter-spacing:0.08em;margin-bottom:4px;">📋 ACTIVE CAFE ORDER · ${order.guest.toUpperCase()}</div>
          <div style="font-size:12.5px;color:#eef2ff;margin-bottom:10px;">"${order.quote}" — <strong>${orderRec.icon} ${orderRec.name}</strong></div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:8px;">
            ${recipeCardsHtml}
          </div>
        </div>
      `;

    root.innerHTML = `
      <div style="position:fixed;top:14px;left:14px;right:14px;display:flex;align-items:center;justify-content:space-between;gap:10px;pointer-events:none;">
        <div style="pointer-events:auto;padding:10px 14px;border-radius:14px;background:rgba(16,18,36,0.9);border:1.5px solid rgba(246,210,122,0.6);color:#fff;backdrop-filter:blur(10px);">
          <div style="font-size:10px;font-weight:800;letter-spacing:0.1em;color:#f6d27a;">🍳 HUGGA MUG CAFE · REALISTIC COOKING GAME</div>
          <div style="font-size:13px;font-weight:800;">Score: ${totalScore} · Dishes Served: ${dishesCompleted}${lastRating ? ` · Last: ${lastRating}` : ''}</div>
        </div>
        <div style="display:flex;gap:6px;pointer-events:auto;flex-wrap:wrap;">
          ${(['overview', 'prep', 'stove', 'serve'] as const)
            .map(
              (cam) => `<button class="interactive" data-cook-cam="${cam}" style="min-height:40px;padding:6px 11px;border-radius:10px;border:1px solid ${cameraMode === cam ? '#f6d27a' : 'rgba(255,255,255,0.22)'};background:${cameraMode === cam ? 'rgba(232,148,54,0.85)' : 'rgba(16,18,36,0.85)'};color:#fff;font-size:11px;font-weight:800;cursor:pointer;">📷 ${cam.toUpperCase()}</button>`
            )
            .join('')}
          <button class="interactive" id="cook-exit-btn" style="min-height:40px;padding:6px 14px;border-radius:10px;border:1.5px solid rgba(255,155,155,0.7);background:rgba(182,42,58,0.88);color:#fff;font-size:12px;font-weight:800;cursor:pointer;">← Return to Cafe</button>
        </div>
      </div>

      <div style="position:fixed;bottom:14px;left:50%;transform:translateX(-50%);width:min(740px,95vw);display:flex;flex-direction:column;gap:8px;pointer-events:none;">
        <div style="align-self:center;padding:6px 14px;border-radius:999px;background:rgba(16,18,36,0.86);border:1px solid rgba(255,255,255,0.2);color:#ffe7a8;font-size:12px;font-weight:700;">${statusBanner}</div>
        ${activePanelHtml}
      </div>
    `;

    root.querySelector('#cook-exit-btn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      exit();
    });
    root.querySelector('#cook-cancel-recipe')?.addEventListener('click', (e) => {
      e.stopPropagation();
      selectedRecipe = null;
      cookingActive = false;
      cameraMode = 'overview';
      renderUI();
    });
    root.querySelector('#cook-do-action')?.addEventListener('click', (e) => {
      e.stopPropagation();
      performStepAction();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-cook-recipe]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        startRecipe(btn.dataset.cookRecipe as CookingRecipeId);
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-cook-heat]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        heatLevel = btn.dataset.cookHeat as 'low' | 'medium' | 'high';
        renderUI();
      });
    });
    root.querySelectorAll<HTMLButtonElement>('[data-cook-cam]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        cameraMode = btn.dataset.cookCam as 'overview' | 'prep' | 'stove' | 'serve';
        renderUI();
      });
    });
  };

  const enter = (camera: THREE.PerspectiveCamera, onExit: () => void, onXp?: (xp: number, reason: string) => void) => {
    active = true;
    exitCb = onExit;
    xpCb = onXp;
    group.visible = true;
    cameraMode = 'overview';
    const preset = CAM_PRESETS.overview;
    camCurPos.copy(ORIGIN).add(preset.pos);
    camCurLook.copy(ORIGIN).add(preset.look);
    camera.position.copy(camCurPos);
    camera.lookAt(camCurLook);
    renderUI();
  };

  const exit = () => {
    if (!active) return;
    active = false;
    cookingActive = false;
    group.visible = false;
    if (uiRoot) uiRoot.innerHTML = '';
    const cb = exitCb;
    exitCb = null;
    cb?.();
  };

  const update = (dt: number, elapsed: number, camera: THREE.PerspectiveCamera) => {
    if (!active) return;
    const clampedDt = Math.min(dt, 0.05);

    // Smooth kitchen camera preset interpolation
    const preset = CAM_PRESETS[cameraMode];
    const targetPos = ORIGIN.clone().add(preset.pos);
    const targetLook = ORIGIN.clone().add(preset.look);
    camCurPos.lerp(targetPos, Math.min(1, clampedDt * 6.5));
    camCurLook.lerp(targetLook, Math.min(1, clampedDt * 7.5));
    camera.position.copy(camCurPos);
    camera.lookAt(camCurLook);

    // Animate knife chop motion
    if (knifeAnimTimer > 0) {
      knifeAnimTimer = Math.max(0, knifeAnimTimer - clampedDt);
      knifeGroup.rotation.z = Math.sin(knifeAnimTimer * 28) * 0.45;
      knifeGroup.position.y = 1.08 + Math.abs(Math.sin(knifeAnimTimer * 28)) * 0.08;
    } else {
      knifeGroup.rotation.z = 0;
      knifeGroup.position.y = 1.08;
    }

    // Animate burner flame, steam & cooking progress bar
    if (cookingActive && selectedRecipe) {
      const step = selectedRecipe.steps[stepIndex];
      const dur = step?.cookSeconds ?? 4.5;
      const heatMult = heatLevel === 'high' ? 1.25 : heatLevel === 'low' ? 0.78 : 1.0;
      cookProgress = Math.min(1.32, cookProgress + (clampedDt * heatMult) / dur);
      flameMat.emissiveIntensity = heatLevel === 'high' ? 3.8 : heatLevel === 'medium' ? 2.4 : 1.4;
      steamMat.opacity = Math.min(0.55, cookProgress * 0.55);
      // Gradually deepen tea/oil color while cooking
      cookLiquidMat.color.setHex(cookProgress > 1.15 ? 0x3b2010 : selectedRecipe.dishColor);
      const bar = uiRoot?.querySelector<HTMLDivElement>('#cook-progress-bar');
      if (bar) {
        bar.style.width = `${Math.min(100, Math.round((cookProgress / 1.3) * 100))}%`;
        bar.style.background = cookProgress > 1.15 ? '#ff5555' : cookProgress >= 0.82 ? '#58e88c' : '#f6b83b';
      }
    } else {
      flameMat.emissiveIntensity = 0;
      steamMat.opacity = Math.max(0, steamMat.opacity - clampedDt * 1.5);
    }

    for (let i = 0; i < steamPuffs.length; i++) {
      const p = steamPuffs[i];
      p.position.y = 1.36 + ((elapsed * 0.55 + i * 0.17) % 0.85);
    }
  };

  return {
    group,
    isActive: () => active,
    enter,
    exit,
    update,
    getDebugState: () => ({
      active,
      selectedRecipe: selectedRecipe?.id ?? null,
      stepIndex,
      totalScore,
      dishesCompleted,
      completedRecipes: Array.from(completedRecipeIds),
      cameraMode,
    }),
    dispose() {
      exit();
      uiRoot?.remove();
      uiRoot = null;
    },
  };
}
