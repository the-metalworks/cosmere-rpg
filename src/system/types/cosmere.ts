export const enum Size {
    Small = 'small',
    Medium = 'medium',
    Large = 'large',
    Huge = 'huge',
    Garguantuan = 'gargantuan',
}

/**
 * A non-exhaustive list of creature types.
 * Used to provide standard options.
 */
export const enum CreatureType {
    Custom = 'custom',
    Humanoid = 'humanoid',
    Animal = 'animal',
}

/**
 * A non-exhaustive list of conditions
 */
export const enum Status {
    Afflicted = 'afflicted',
    Blind = 'blind',
    Burrowing = 'burrowing',
    Depleted = 'depleted',
    Determined = 'determined',
    Diminished = 'diminished',
    Disoriented = 'disoriented',
    Empowered = 'empowered',
    Enhanced = 'enhanced',
    Exhausted = 'exhausted',
    Flying = 'flying',
    Focused = 'focused',
    Hidden = 'hidden',
    Immobilized = 'immobilized',
    Invisible = 'invisible',
    Prone = 'prone',
    Restrained = 'restrained',
    Slowed = 'slowed',
    Stunned = 'stunned',
    Surprised = 'surprised',
    Unconscious = 'unconscious',
    Dead = 'dead',
}

export const enum InjuryType {
    FleshWound = 'flesh_wound',
    ShallowInjury = 'shallow_injury',
    ViciousInjury = 'vicious_injury',
    PermanentInjury = 'permanent_injury',
    Death = 'death',
}

export const enum AttributeGroup {
    Physical = 'phy',
    Cognitive = 'cog',
    Spiritual = 'spi',
}

export const enum Attribute {
    Strength = 'str',
    Speed = 'spd',
    Intellect = 'int',
    Willpower = 'wil',
    Awareness = 'awa',
    Presence = 'pre',
}

export const enum Resource {
    Health = 'hea',
    Focus = 'foc',
    Investiture = 'inv',
}

export enum Skill {
    Agility = 'agi',
    Athletics = 'ath',
    HeavyWeapons = 'hwp',
    LightWeapons = 'lwp',
    Stealth = 'stl',
    Thievery = 'thv',

    Crafting = 'cra',
    Deduction = 'ded',
    Discipline = 'dis',
    Intimidation = 'inm',
    Lore = 'lor',
    Medicine = 'med',

    Deception = 'dec',
    Insight = 'ins',
    Leadership = 'lea',
    Perception = 'prc',
    Persuasion = 'prs',
    Survival = 'sur',

    Allomancy = 'all',
}
// export type Skill = (typeof Skills)[keyof typeof Skills];

export const enum DerivedStatistic {
    MovementRate = 'mvr',
    LiftingCapactiy = 'lif',
    RecoveryDie = 'rcd',
}

export const enum PathType {
    Heroic = 'heroic',
}

export const enum PowerType {
    None = 'none',
}

/**
 * The categories of weapon available
 */
export const enum WeaponType {
    Light = 'light_wpn',
    Heavy = 'heavy_wpn',
    Special = 'special_wpn',
}

/**
 * The ids of all default system weapons.
 * This is not an exhaustive list of all possible weapons,
 * but is used to populate the `CONFIG.COSMERE.weapons` property.
 */
export const enum WeaponId {
    // Special
    Improvised = 'improvised',
    Unarmed = 'unarmed',
}

/**
 * The ids of all default system armors.
 * This is not an exhaustive list of all possible weapons,
 * but is used to populate the `CONFIG.COSMERE.armors` property.
 */
export const enum ArmorId {}

export const enum ExpertiseType {
    Armor = 'armor',
    Cultural = 'cultural',
    Specialist = 'specialist',
    Utility = 'utility',
    Weapon = 'weapon',
}

/**
 * The ids of all default system weapon traits.
 * This is not an exhaustive list of all possible weapon traits,
 * but is used to populate the `CONFIG.COSMERE.traits.weaponTraitIds` property.
 */
export const enum WeaponTraitId {
    Cumbersome = 'cumbersome',
    Dangerous = 'dangerous',
    Deadly = 'deadly',
    Defensive = 'defensive',
    Discreet = 'discreet',
    Indirect = 'indirect',
    Loaded = 'loaded',
    Momentum = 'momentum',
    Offhand = 'offhand',
    Pierce = 'pierce',
    Quickdraw = 'quickdraw',
    Thrown = 'thrown',
    TwoHanded = 'two_handed',
    Unique = 'unique',
    Fragile = 'fragile',
    Reach = 'reach',
}

/**
 * The ids of all default system armor traits.
 * This is not an exhaustive list of all possible armor traits,
 * but is used to populate the `CONFIG.COSMERE.traits.armorTraitIds` property.
 */
export const enum ArmorTraitId {
    Cumbersome = 'cumbersome',
    Dangerous = 'dangerous',
    Presentable = 'presentable',
    Unique = 'unique',
}

export const enum AdversaryRole {
    Minion = 'minion',
    Rival = 'rival',
    Boss = 'boss',
}

export const enum DeflectSource {
    None = 'none',
    Armor = 'armor',
}

export const enum ActivationType {
    None = 'none',
    Utility = 'utility',
    SkillTest = 'skill_test',
}

export const enum ItemConsumeType {
    /**
     * Actor resource, e.g. health, focus, investiture
     */
    Resource = 'resource',

    /**
     * Item resource, e.g. uses, charges
     */
    ItemResource = 'item_resource',

    Item = 'item',
}

export const enum ItemResource {
    Uses = 'uses',
    Charges = 'charges',
    Ammo = 'ammo',
}

export const enum ItemResourceRechargeType {
    PerScene = 'per_scene',
}

export const enum EquipType {
    Hold = 'hold', // Item that you equip by holding it (either in one or two hands)
    Wear = 'wear', // Item that you equip by wearing it
    Equip = 'equip', // Item that you equip generically
}

export const enum HoldType {
    OneHanded = 'one_handed',
    TwoHanded = 'two_handed',
}

export const enum EquipHand {
    Main = 'main_hand',
    Off = 'off_hand',
}

export const enum EquipmentType {
    Basic = 'basic',
}

export const enum ActionVisibilityType {
    Default = 'default',
    Always = 'always',
    Never = 'never',
    EffectActive = 'effect-active',
    EffectInactive = 'effect-inactive',
    //TODO: "Effect about to end"?
    Equipped = 'equipped',
    Unequipped = 'unequipped',
}

export const enum ActionType {
    Basic = 'basic',
    Ancestry = 'ancestry',
    Adversary = 'adversary',
}

export const enum ActionCostType {
    Action = 'act',
    Reaction = 'rea',
    FreeAction = 'fre',
    Special = 'spe',
}

export const enum AttackType {
    Melee = 'melee',
    Ranged = 'ranged',
}

export enum DieSize {
    D4 = 'd4',
    D6 = 'd6',
    D8 = 'd8',
    D10 = 'd10',
    D12 = 'd12',
    D20 = 'd20',
    D100 = 'd100',
}

export enum DamageType {
    Energy = 'energy',
    Impact = 'impact',
    Keen = 'keen',
    Spirit = 'spirit',
    Vital = 'vital',
    Healing = 'heal',
}

export const enum MovementType {
    Walk = 'walk',
    Swim = 'swim',
    Fly = 'fly',
}

export const enum RestType {
    Short = 'short',
    Long = 'long',
}

export const enum ImmunityType {
    Damage = 'damage',
    Condition = 'condition',
}

export const enum EffectListType {
    Inactive = 'inactive',
    Passive = 'passive',
    Temporary = 'temporary',
}

/* --- System --- */

export const enum ActorType {
    Character = 'character',
    Adversary = 'adversary',
}

export const enum ItemType {
    Weapon = 'weapon',
    Armor = 'armor',
    Equipment = 'equipment',
    Loot = 'loot',

    Ancestry = 'ancestry',
    Culture = 'culture',
    Path = 'path',
    Talent = 'talent',
    Trait = 'trait',

    Action = 'action',

    Injury = 'injury',
    Connection = 'connection',
    Goal = 'goal',

    Power = 'power',

    EffectsContainer = 'effects_container',
    TalentTree = 'talent_tree',
}

export const enum TurnSpeed {
    Fast = 'fast',
    Slow = 'slow',
}

export const enum Theme {
    Default = 'default',
}

/**
 * The unit system used to display distances and weights throughout the system.
 */
export const enum UnitSystem {
    Imperial = 'imperial',
    Metric = 'metric',
}

/**
 * Configurable behaviors to be done on an ActiveEffect expiring
 */

export const enum OnExpiryAction {
    Disable = 'disable',
    Delete = 'delete',
}
