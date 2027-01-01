# Spec Delta

## Purpose

Connects two nearby phones on the same Wi-Fi by scanning QR codes, with no server, and gathers both players in a lobby before a match.

## ADDED Requirements

### Requirement: Hosting or joining
The start screen SHALL offer Host and Join for a two-phone match, next to the practice match. The player SHALL be able to cancel at any time before the match starts and return to the start screen.

#### Scenario: Cancel while pairing
- **WHEN** the host cancels while their code is shown
- **THEN** the start screen appears and that code can no longer be used to join

### Requirement: Player names
Each player SHALL have a name of 1 to 12 characters, which SHALL be remembered on the device. A player who has not entered one SHALL be called Player. Each phone SHALL label its own player You.

#### Scenario: Name is remembered
- **WHEN** a player enters the name Gabe, hosts a match and later reopens the page
- **THEN** the name is still Gabe

#### Scenario: Name is blank
- **WHEN** a player joins with a name made only of spaces
- **THEN** the other phone shows them as Player

### Requirement: Pairing with two scans
The guest SHALL scan a code on the host's phone, and the host SHALL then scan a code on the guest's phone. Pairing SHALL need no other step and SHALL send nothing to any server.

#### Scenario: Both scans done
- **WHEN** the guest has scanned the host's code and the host has scanned the guest's code on the same Wi-Fi
- **THEN** both phones show the lobby with both names

#### Scenario: No internet
- **WHEN** both phones have the page open and the Wi-Fi has no internet connection
- **THEN** pairing and the whole match still work

### Requirement: Making the second scan clear
Both phones SHALL show which of the two scans comes next and who does it. The host's phone SHALL show its camera picture together with its code, and SHALL read the guest's code without a tap.

#### Scenario: Guest has scanned
- **WHEN** the guest's phone has read the host's code
- **THEN** it shows its own code, says that it is not connected yet, and asks the guest to hold it in front of the host's camera

### Requirement: Wrong codes
A code that does not belong to this pairing SHALL be ignored with a short reason, and scanning SHALL continue.

#### Scenario: Unrelated code
- **WHEN** the camera sees a QR code with a web link
- **THEN** the phone says that it is not a Bastion code and keeps scanning

#### Scenario: Answer for an older code
- **WHEN** the host starts again and scans the guest's code from the earlier try
- **THEN** the phone says that the code is from an earlier try and keeps scanning

### Requirement: Phones that cannot connect
If the phones are not connected 15 s after the host scans the guest's code, the host's phone SHALL say so, suggest checking that both are on the same Wi-Fi, and offer to try again. The guest's phone SHALL keep its code on screen and offer to start over.

#### Scenario: Network blocks the phones
- **WHEN** both codes are scanned on a network that blocks traffic between phones
- **THEN** after 15 s the host sees the advice and a Try again button

#### Scenario: Host is slow to scan
- **WHEN** the host scans the guest's code 40 s after it appeared
- **THEN** the phones still connect

### Requirement: Camera access
The camera SHALL be used only while pairing. If it is refused or not available, the phone SHALL say why and how to fix it.

#### Scenario: Camera is refused
- **WHEN** the player does not allow the camera
- **THEN** the phone explains that pairing needs it and offers to try again

#### Scenario: Page is not secure
- **WHEN** the page was opened at an address where browsers block the camera
- **THEN** Host and Join say that two-phone play needs the secure address, and the practice match still works

#### Scenario: Connected
- **WHEN** the phones connect
- **THEN** the camera is turned off on both

### Requirement: Same version
Two phones SHALL play together only if they run the same version of the game.

#### Scenario: One phone has an older version
- **WHEN** phones with different versions connect
- **THEN** both say that the versions differ and ask the players to reload the page, and no match starts

### Requirement: Lobby
Once connected, both phones SHALL show both names. Only the host SHALL be able to start the match. It SHALL use the timers chosen on the host's start screen, and the guest SHALL see those timers.

#### Scenario: Host starts
- **WHEN** the host has Rebuild set to 40 s and taps Start
- **THEN** both phones begin in Claim, and every Rebuild lasts 40 s on both

#### Scenario: Guest leaves the lobby
- **WHEN** the guest leaves before the match starts
- **THEN** the host is told and can pair again
