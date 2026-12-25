export type AdventureId = 'numeralia' | 'arithmos' | 'enigmora' | 'chora' | 'preludio';

export type ProtagonistId = 'aren' | 'nira';

export type Vec3Tuple = [number, number, number];

export type GameProgressStatus = 'non_iniziato' | 'in_corso' | 'completato';

export type ChoraGameId =
  | 'sequenze'
  | 'matrici'
  | 'equazioni'
  | 'bilancia'
  | 'quadrati'
  | 'fiammiferi'
  | 'codice'
  | 'sudoku'
  | 'pixelarium'
  | 'tangram'
  | 'cinque_case'
  | 'labirinto';

export type MeshVariant =
  | 'runic_stele'
  | 'sundial'
  | 'compass_pedestal'
  | 'ratio_obelisk'
  | 'stone_well'
  | 'lantern_post'
  | 'ancient_chest'
  | 'scale_pedestal'
  | 'stone_slab'
  | 'chalkboard'
  | 'chess_table'
  | 'loom_frame'
  | 'combination_door'
  | 'pickup_item';

export type ExitStyle = 'arch' | 'path' | 'steps' | 'boat' | 'door';

export type ObjectStateId = 'default' | 'closed' | 'open' | 'inactive' | 'active';

export interface InventoryItemDef {
  id: string;
  name: string;
  description: string;
  iconKind: 'key' | 'crystal' | 'weight' | 'lens' | 'map' | 'package' | 'compass';
  accentHex: string;
  mapAdventureId?: AdventureId;
}

export interface AdventureMeta {
  id: AdventureId;
  name: string;
  subtitle: string;
  description: string;
  accentHex: string;
  startingPlaceId: string;
}

export interface DialogueLine {
  speaker: 'character' | 'player';
  text: string;
  /** Se true, questa battuta contiene la parola/concetto chiave che sblocca il passo successivo */
  isKeyLine?: boolean;
  /** Flag di storia sbloccato al completamento di questa battuta */
  unlocksFlag?: string;
  /** Testo dell'indizio salvato nel Diario al completamento di questa battuta */
  clueSummary?: string;
  /** Opzionale: assegna un oggetto all'inventario al completamento di questa battuta */
  grantsItemId?: string;
}

export interface DialogueChoice {
  id: string;
  label: string;
  nextNodeId: string;
  /** Opzionale: mostra la scelta solo dopo aver sbloccato un flag */
  requiresFlag?: string;
  /** Opzionale: nasconde la scelta una volta sbloccato questo flag */
  hideIfFlag?: string;
  /** Opzionale: mostra la scelta solo se il giocatore possiede l'oggetto */
  requiresItemId?: string;
  /** Opzionale: consuma un oggetto dell'inventario al click della scelta */
  consumesItemId?: string;
  /** Opzionale: assegna un oggetto all'inventario al click della scelta */
  grantsItemId?: string;
  /** Opzionale: assegna monete al click della scelta */
  grantsCoins?: number;
  /** Opzionale: sblocca un flag al click della scelta */
  unlocksFlag?: string;
  /** Opzionale: indizio aggiunto al Diario al click della scelta */
  clueSummary?: string;
  /** Opzionale: azione speciale al click della scelta */
  action?: 'swap_protagonist' | 'open_lumenia_finale';
}

export interface DialogueNode {
  id: string;
  lines: DialogueLine[];
  choices?: DialogueChoice[];
  endsDialogue?: boolean;
}

export type VoiceAgeGroup = 'mature' | 'young';
export type VoiceGenderHint = 'male' | 'female' | 'neutral';

export interface VoiceProfile {
  voiceId?: string;
  pitch: number;
  rate: number;
  preferredVoices?: string[];
  ageGroup?: VoiceAgeGroup;
  gender?: VoiceGenderHint;
  priority?: number;
}

export interface CharacterDialogueData {
  characterId: string;
  name: string;
  role: string;
  portraitPath: string;
  placeholderColor: string;
  voiceProfile?: VoiceProfile;
  initialNodeId: string;
  nodes: Record<string, DialogueNode>;
}

export interface SceneObjectData {
  id: string;
  name: string;
  description: string;
  kind: 'object' | 'sprite_character';
  characterId?: string;
  meshVariant?: MeshVariant;
  spritePath?: string;
  placeholderColor?: string;
  position: Vec3Tuple;
  rotationY?: number;
  scale?: number;
  initialState?: ObjectStateId;
  stateDescriptions?: Partial<Record<ObjectStateId, string>>;
  portable?: boolean;
  collectItemId?: string;
  canToggleOpen?: boolean;
  acceptsItemId?: string;
  stateOnUseItem?: ObjectStateId;
  onUseItemDescription?: string;
  rewardItemId?: string;
  puzzleId?: string;
  puzzleActionLabel?: string;
  /** Tipo di interfaccia integrata dichiarata dall'oggetto per il proprio enigma */
  consoleType?: ObjectConsoleType;
  /** Collegamento a uno dei 12 santuari di logica della Chora integrati sulla superficie dell'oggetto */
  choraGameId?: ChoraGameId;
  choraSurfaceKind?: PuzzleSurfaceKind;
  choraSurfaceLabel?: string;
  /** Collegamento alla sequenza ordinata di 8 esercizi del luogo sulla superficie dell'oggetto */
  exercisePlaceId?: string;
  exerciseSurfaceKind?: PuzzleSurfaceKind;
  exerciseSurfaceLabel?: string;
  /** Tipo di interfaccia integrata dichiarata dall'oggetto per gli esercizi del luogo */
  exerciseConsoleType?: ObjectConsoleType;
  /** Configurazione dati per variare il tipo di interazione per singolo esercizio (slot 1..8) */
  exerciseSlotConfigs?: Partial<Record<number, ExerciseSlotInteractionConfig>>;
  /** Angolo fisso sull'anello 360° della scena (0° = Nord/-Z, 90° = Est/+X, 180° = Sud/+Z, 270° = Ovest/-X) */
  ringAngleDeg?: number;
  /** Nome opzionale del modello 3D in assets/models (es. 'eldrin.glb') */
  modelPath?: string;
}

export type MapPuzzleDiagramKind =
  | 'numeralia_grid'
  | 'arithmos_scale'
  | 'enigmora_cartesian'
  | 'numeralia_expression'
  | 'numeralia_fractions'
  | 'arithmos_percent'
  | 'arithmos_pythagoras'
  | 'enigmora_equation'
  | 'enigmora_volume';

export type KeypadMode = 'alphanumeric_grid' | 'numeric' | 'coordinate';

export type ObjectConsoleType =
  | 'stele_digits'
  | 'analog_dial'
  | 'chalkboard_tiles'
  | 'combination_lock'
  | 'parchment_keypad'
  | 'fraction_pie'
  | 'number_line'
  | 'balance_scale'
  | 'coordinate_grid'
  | 'order_tiles'
  | 'measure_ruler'
  | 'data_table';

export interface ObjectConsoleConfig {
  totalSlices?: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  gridMode?: 'alphanumeric' | 'cartesian';
  cols?: string[];
  rows?: number[];
  startCell?: string;
  cartesianRange?: number;
  tilePool?: string[];
  orderMode?: 'digits' | 'sort_pick_median';
  tableHeaders?: string[];
  tableMode?: 'abacus' | 'columns';
  shapeLabel?: string;
  rulerSegments?: Array<{ label: string; value: number }>;
  balanceVariableLabel?: string;
  balanceLeftCoeff?: number;
  balanceLeftConstant?: number;
  balanceRightCoeff?: number;
  balanceRightValue?: number;
  balanceTarget?: number;
  weights?: number[];
}

export interface ExerciseSlotInteractionConfig {
  consoleType: ObjectConsoleType;
  config?: ObjectConsoleConfig;
}

export type PuzzleSurfaceKind =
  | 'stone_slab'
  | 'parchment'
  | 'chalkboard'
  | 'chess_table'
  | 'loom'
  | 'combination_door';

export type HintTier = 'spinta' | 'indizio' | 'soluzione_guidata';

export interface CharacterDifficultyHint {
  characterId: string;
  characterName: string;
  tier?: HintTier;
  tierLabel?: string;
  text: string;
}

export interface PuzzleProgressEntry {
  input: string;
  hintOpened?: boolean;
  selectedHintLevel?: 1 | 2 | 3;
  customState?: unknown;
}

export interface ChoraGameProgressEntry {
  activeLevelIndex: number; // 0..9
  activeStageIndex: number; // 0..7
  clearedByLevel: Record<number, number[]>; // levelNumber (1..10) -> stageIndices (0..7)
  stageDrafts?: Record<string, unknown>; // `${levelNumber}:${stageIndex}` -> bozza stato parziale
  hintOpened?: boolean;
  selectedHintLevel?: 1 | 2 | 3;
}

export interface ExercisePlaceMeta {
  activeSlotIndex: number; // 0..7
  hintOpened?: boolean;
  selectedHintLevel?: 1 | 2 | 3;
}

export interface PuzzleData {
  id: string;
  adventureId: AdventureId;
  placeId?: string;
  difficultyLevel?: 1 | 2 | 3;
  topicTag?: string;
  title: string;
  surfaceKind: PuzzleSurfaceKind;
  surfaceLabel: string;
  consoleType: ObjectConsoleType;
  interactionConfig?: ObjectConsoleConfig;
  prompt: string;
  hint: string;
  diagramKind: MapPuzzleDiagramKind;
  keypadMode: KeypadMode;
  acceptedAnswers: string[];
  rewardItemId: string;
  successFeedback: string;
  unlocksFlag?: string;
  clueSummary?: string;
}

export type CompassDirection = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export interface SceneExitData {
  id: string;
  label: string;
  description: string;
  targetPlaceId?: string;
  targetViewpointId: string;
  style: ExitStyle;
  position: Vec3Tuple;
  rotationY?: number;
  /** Direzione cardinale fissa sull'anello 360° della scena */
  direction?: CompassDirection;
  /** Angolo fisso in gradi sull'anello 360° della scena (0° = Nord/-Z) */
  ringAngleDeg?: number;
  /** Se presente, questo passaggio di storia si apre solo dopo aver sbloccato la battuta chiave */
  requiresStoryFlag?: string;
  lockedHint?: string;
}

export interface ViewpointData {
  id: string;
  name: string;
  description: string;
  cameraPosition: Vec3Tuple;
  cameraLookAt: Vec3Tuple;
  /** Punto centrale della scena 360° da cui ruota la camera */
  center?: Vec3Tuple;
  /** Indica che il punto di vista è stato unificato in scena unica a 360° */
  isPanorama360?: boolean;
  /** Numero massimo di alberi visibili per mantenere la fluidità del punto di vista */
  maxTrees?: number;
  objects: SceneObjectData[];
  exits: SceneExitData[];
}

export type EnvironmentTheme =
  | 'courtyard_stone'
  | 'forest_grove'
  | 'river_bridge'
  | 'garden_arches'
  | 'harbor_pier'
  | 'temple_terrace'
  | 'coastal_ruins'
  | 'cliff_overlook'
  | 'lighthouse_peak';

export type PlaceLayoutKind =
  | 'temple_sanctuary'
  | 'milestone_trail'
  | 'arched_river_bridge'
  | 'market_fountain_plaza'
  | 'harbor_scales_quay'
  | 'mosaic_quad_terrace'
  | 'open_scriptorium'
  | 'cliff_watchtower'
  | 'coordinate_lighthouse'
  | 'chora_harbor_quay'
  | 'chora_stone_woods'
  | 'chora_sanctuary_garden'
  | 'chora_sea_cliff'
  | 'temple_sequences'
  | 'temple_matrices'
  | 'temple_equations'
  | 'temple_balance'
  | 'temple_magic_squares'
  | 'temple_segments'
  | 'temple_secret_code'
  | 'temple_order_grid'
  | 'temple_pixelarium'
  | 'temple_figures'
  | 'temple_five_houses'
  | 'temple_logic_maze'
  | 'preludio_harbor_dock'
  | 'preludio_lighthouse_warehouse'
  | 'preludio_cliff_gallery'
  | 'preludio_beacon_tower'
  | 'preludio_fishers_quay'
  | 'preludio_gulls_cliff';

export interface PlaceVisualPalette {
  skyTopHex: string;
  skyMidHex: string;
  skyHorizonHex: string;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: Vec3Tuple;
  hemiSkyColor: number;
  hemiGroundColor: number;
  hemiIntensity: number;
  isOutdoorWarm: boolean;
  groundColor: number;
  pavingPrimary: number;
  pavingSecondary: number;
  stoneLight: number;
  stoneMid: number;
  stoneDark: number;
  accentColor: number;
  foliageBaseColor: number;
  waterColor?: number;
}

export type AmbientPropKind =
  | 'vase'
  | 'bench'
  | 'basket'
  | 'lantern'
  | 'books'
  | 'sack'
  | 'crate'
  | 'barrel'
  | 'woodpile'
  | 'amphora'
  | 'signpost'
  | 'clothesline'
  | 'broken_statue'
  | 'open_book';

export interface PlaceVisualSpec {
  placeId: string;
  layoutKind: PlaceLayoutKind;
  landmarkName: string;
  landmarkPosition: Vec3Tuple;
  landmarkAnchor: Vec3Tuple;
  landmarkRotationY: number;
  palette: PlaceVisualPalette;
  propRadiusMin: number;
  propRadiusMax: number;
  propKinds: AmbientPropKind[];
  bannerColors: [number, number, number];
  particleColor: number;
}

export interface PlaceData {
  id: string;
  adventureId: AdventureId;
  name: string;
  subtitle: string;
  environmentTheme: EnvironmentTheme;
  initialViewpointId: string;
  partnerPosition?: Vec3Tuple;
  /** Punto centrale della scena unica a 360° */
  ringCenter?: Vec3Tuple;
  /** Raggio di riferimento dell'anello oggetti/personaggi */
  ringRadius?: number;
  /** Numero di punti di vista precedenti unificati nella scena unica */
  removedViewpointsCount?: number;
  characterHints?: Record<1 | 2 | 3, CharacterDifficultyHint>;
  viewpoints: ViewpointData[];
}

export interface PlaceSheet extends PlaceData, Omit<PlaceVisualSpec, 'placeId'> {
  placeId: string;
  buildingKind: string;
  buildingMatchSummary: string;
  partnerPosition: Vec3Tuple;
}

export type TextSpeed = 'slow' | 'normal' | 'fast';

export type PortraitStyle = 'auto' | 'fantasy_2d' | 'model_3d';

export interface CharacterVoiceOverride {
  pitch: number;
  rate: number;
}

export interface TerrarkanaSettings {
  textSpeed: TextSpeed;
  portraitStyle?: PortraitStyle;
  showControlHints: boolean;
  autoFullscreenOnEnter: boolean;
  voiceEnabled: boolean;
  animationsEnabled: boolean;
  characterVoiceAssignments?: Record<string, string>;
  characterVoiceTuning?: Record<string, CharacterVoiceOverride>;
}

export type SaveSlotId = 'slot1' | 'slot2' | 'slot3';

export interface SaveSlotSnapshot {
  activeProtagonist?: ProtagonistId;
  lastAdventureId: AdventureId | null;
  lastPlaceId?: string | null;
  lastViewpointId?: string | null;
  visitedPlaces: string[];
  lastVisitedAt: Record<string, string>;
  inventoryItems: string[];
  inventoryItemsByAdventure?: Partial<Record<AdventureId, string[]>>;
  collectedObjectIds: string[];
  objectStates: Record<string, ObjectStateId>;
  storyFlags: Record<string, boolean>;
  unlockedClues: string[];
  completedDialogueIds?: string[];
  solvedPuzzleIds: string[];
  puzzleProgress?: Record<string, PuzzleProgressEntry>;
  choraProgress?: Partial<Record<ChoraGameId, ChoraGameProgressEntry>>;
  exerciseProgressByPlace?: Record<string, number[]>;
  exerciseDrafts?: Record<string, string>;
  exerciseMetaByPlace?: Record<string, ExercisePlaceMeta>;
  coins?: number;
  coinsByAdventure?: Partial<Record<AdventureId, number>>;
  choraFreeTripUsed?: boolean;
  storyFragments?: string[];
}

export interface SaveSlotRecord {
  slotId: SaveSlotId;
  savedAt: string;
  snapshot: SaveSlotSnapshot;
}

export interface TerrarkanaSaveData {
  version: 1;
  activeProtagonist: ProtagonistId;
  lastAdventureId: AdventureId | null;
  lastPlaceId?: string | null;
  lastViewpointId?: string | null;
  lastSavedAt?: string | null;
  visitedPlaces: string[];
  lastVisitedAt: Record<string, string>;
  inventoryItems: string[];
  inventoryItemsByAdventure?: Partial<Record<AdventureId, string[]>>;
  collectedObjectIds: string[];
  objectStates: Record<string, ObjectStateId>;
  storyFlags: Record<string, boolean>;
  unlockedClues: string[];
  completedDialogueIds: string[];
  storyFragments: string[];
  solvedPuzzleIds: string[];
  puzzleProgress: Record<string, PuzzleProgressEntry>;
  choraProgress: Partial<Record<ChoraGameId, ChoraGameProgressEntry>>;
  exerciseProgressByPlace: Record<string, number[]>;
  exerciseDrafts: Record<string, string>;
  exerciseMetaByPlace: Record<string, ExercisePlaceMeta>;
  coins: number;
  coinsByAdventure?: Partial<Record<AdventureId, number>>;
  choraFreeTripUsed: boolean;
  settings: TerrarkanaSettings;
  slots: Record<SaveSlotId, SaveSlotRecord | null>;
}
