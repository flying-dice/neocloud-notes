Feature: Browse notes in the Fleet window
  As a Notes user, I want the approved iPad layout to fit my window so that I can move between folders and read or edit a note.

  Scenario: Browse folders and notes on iPad
    Given the Notes demo is open at 1032 by 1352
    Then the folders, grouped notes and editor are visible together
    And the selected folder and note are tinted
    And the browser uses the local Fleet window and controls

  Scenario: Navigate from a compact window
    Given the Notes demo is open at 768 pixels wide
    When I open Folders and choose Work
    Then the folders drawer closes and the Work list stays beside the editor
    When I resize to 360 pixels wide and open a note
    Then the selected note occupies the window without horizontal overflow
    When I use Back to Work
    Then the Work list is visible again

  Scenario: Read the grouped list in dark mode
    Given the Notes demo is open at 1032 by 1352 in dark mode
    Then the note list and detail follow the dark appearance
    And the note groups and selected note remain distinguishable
