### Patch 3.2.2
<sup>2026-12-30</sup>

Another quick hotfix to make Adversary skills editable again with the new visibility settings.

#### 🛠️ Full Changelog

🐛 **Bug Fixes**

* Provided full context to configure-skills dialog so that adversary skills are editable

<br>

----

### Patch 3.2.1
<sup>2026-12-23</sup>

Quick hotfix for the latest system version to fix the Apply Damage buttons on chat cards.

#### 🛠️ Full Changelog

🐛 **Bug Fixes**

* Fixed "Apply Damage" button setting storing data incorrectly, leading to "Apply Damage" buttons not working

<br>

----

### Patch 3.1.2
<sup>2026-10-09</sup>

Quick hotfix for the latest system version regarding the changes to the roll data API.

#### 🛠️ Full Changelog

🐛 **Bug Fixes**

* Fixed compatibility with modules using the deprecated roll data API format so that more time is given to update to the new method

<br>

----

### Patch 3.1.1
<sup>2026-10-08</sup>

Fixes and changes based on feedback from early access, mostly regarding the starter rules content.

#### 🛠️ Full Changelog

📝 **Features**

* Improved implementation of knucklebones with new action and scaling
* Improved API registration method for actor roll data
* Applications now use their .implementation variant where appropriate, improving compatibility with third-party modules

🐛 **Bug Fixes**

* Fixed an issue that prevented the basic actions *Avoid Danger*, *Grapple*, and *Shove* from using the correct skill
* Fixed an issue where the default resource mode for actors would fail to set, resulting in errors
* Removed use of deprecated FoundryVTT methods and namespaces to somewhat future-proof compatibility and prevent console warning spam in v13

<br>

----

### Patch 3.0.2
<sup>2026-08-18</sup>

Small bug fixes and minor improvements/changes, mostly regarding UI interactions and roll calculations.

#### 🛠️ Full Changelog

📝 **Features**

* Added roll bonus fields to skill and damage sections of weapons

🐛 **Bug Fixes**

* Fixed an issue causing skill tests with a manually-set attribute to display/use the wrong modifier
* Fixed an issue causing skill tests to ignore effects which modify their bonus
* Fixed an issue causing certain items to be impossible to edit or remove
* Fixed an issue causing changes to certain input fields on actor sheets to close expanded notes sections
* Fixed an issue causing embedded actions in a compendium to be impossible to drag and drop anywhere
* Fixed an issue where damage rolls would fail to resolve "default" as an attribute/skill

<br>

----

### Patch 3.0.1
<sup>2026-07-30</sup>

Just a quick patch for some issues in 3.0.0 we noticed after release.

#### 🛠️ Full Changelog

📝 **Features**

* Set 'Adversary Action' action type to roll Athletics on skill tests when 'Default' is selected
* Added expandable description to all effects displayed in the effects tab, rather than just effects with a listed parent

🐛 **Bug Fixes**

* Fixed an issue where Adversary sheets were missing the plus button to add an action or feature to their respective section
* Fixed an issue where weapon strikes were reset to default weapon values in the starter rules compendium, rather than their intended modifiers/damage

<br>

----

### Patch 2.0.5
<sup>2026-02-26</sup>

A few more fixes to document sheets and a styling change in the combat tracker!

#### 🛠️ Full Changelog

🐛 **Bug Fixes**

* Fixed an issue with the last patch which caused actor portraits to not save properly when updated
* Fixed an issue where character sheets would fail to render if an embedded item contained a recharge mode of 'None'
* Fixed an issue with the Restrained condition displaying extra text when hovering it in a character sheet
* Fixed an issue with several talents in the starter rules where the Attribute of their skill test field was undefined
* Fixed an issue causing the fast turn section of the combat tracker to inherit erroneous styling
* Fixed an issue where the actor that used an item was not always passed along the use chain

<br>

----

### Patch 2.0.4
<sup>2026-02-06</sup>

This patch fixes just a couple small bugs related to character sheets and file browser interactions.

#### 🛠️ Full Changelog

🐛 **Bug Fixes**

* Fixed an issue causing character sheet scrolling to be blocked when the Foundry performance mode setting was set to "low"
* Fixed an issue with file browser while hosting on the Forge that prevented using Forge Assets when accessing it from actor and item sheets

<br>

----

### Patch 2.0.3
<sup>2025-11-15</sup>

This patch fixes some larger remaining bugs of the V13 release, addressing issues with the event system, talent trees, and sheets.

**Note.** Patch `2.0.2` contained an issue with our internal data models that could cause problems when deleting entries from collection fields (such as removing an expertise or deleting an event rule). Patch `2.0.2` has been made unavailable from Foundry.

#### 🛠️ Full Changelog

🐛 **Bug Fixes**

* Fixed an issue causing context menus to appear in the wrong location and sometimes be inaccessible
* Resolved a problem where the width of embedded Talent Trees would not account for the name
* Corrected the event system’s `update-item` handler so it no longer requires an item to be configured when the target is set to Equipped Weapon or Equipped Armour
* Fixed an issue causing you to be unable to update event system handlers fields, due to failing data validation
* Adjusted actor sheet styling to prevent the portrait’s shadow from exceeding its bounds, resulting in a black box
* Updated improvised weapons to be correctly configured as Special Weapons in the *Stormlight Starter Rules*

<br>

----

### Patch 2.0.1
<sup>2025-10-30</sup>

This is a small patch addressing some of the issues found in the initial V13 release.

#### 🛠️ Full Changelog

🐛 **Bug Fixes**
* Fixed an issue causing Active Effect changes to be unintentionally persisted when updating ProseMirror fields (Biography, Appearance, Notes) on actor sheets
* Resolved a bug that caused header controls to be duplicated on actor sheets
* Removed the window drop shadow to prevent display issues in Firefox
* Fixed an issue where the selected roll mode was not being respected when rolling any Item (talent, action, etc.) from an actor sheet
