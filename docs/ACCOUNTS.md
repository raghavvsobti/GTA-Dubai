# Accounts

An account keeps the whole story. The player signs in on another device and goes on at the same step. Playing without an account stays possible, then everything stays on the device.

## What the server stores

| Data | Why | How long |
|---|---|---|
| Username, lower case | To sign in. The game asks for a nickname, not a real name | Until the account is deleted |
| scrypt hash of the password | To check the password | Until it changes or the account is deleted |
| SHA-256 hash of the recovery code | To set a new password | Until a new code replaces it |
| One session per device: hash of the token, start, end, browser and system such as "Chrome, Windows" | To stay signed in and to list devices | 30 days, 12 hours for staff. The newest 20 per account |
| The save: name in the game, story step, choices, test results, money, cars, homes, drives, saved places | To go on elsewhere | Until the account is deleted |
| Map reports of the player | To answer them | Until the account is deleted |
| Counters for sign-in tries. The key is a hash of the network address or the username | To stop guessing | At most the length of the window, then the next clean-up removes them |

The server stores no email, no real name, no readable password and no readable recovery code. Its request log holds no addresses. The hosting company keeps its own logs, and its own rules apply to them.

A drive in the save holds the places where it started and ended in the game map. A player who builds a commute from home to work puts these two places into the save.

Everything lies in one database: SQLite on your own server, or PostgreSQL at the company you pick. `DEPLOYMENT.md` lists the choices.

## What the device stores

Without an account: profile, a backup copy of it, the running trip and the settings, in the storage of the browser. With an account also the session token, the username and the last state that device and server agreed on. The recovery code is never stored.

Log out saves first. Then it removes all of this except the settings. If the last progress did not reach the server, the game says so and asks before it removes anything.

## Saving

- The game saves about 2 seconds after each story step, drive, purchase or other change of the profile. After many saves in one hour the gap grows, because the server takes 120 saves per hour.
- Without a connection the progress stays on the device. The game tries again when the connection returns, and at growing intervals up to 2 minutes.
- Two devices at once: the server refuses a save that rests on an old state. The device then joins both states. Finished steps, homes, cars and drives of both count, and money adds up. `API_SPECIFICATION.md` lists the rule for each field.
- Signing in on a device that already has other progress asks first: keep the account, or bring this device into the account. Nothing joins without an answer.
- An expired session keeps the progress on the device. After the same player signs in again it goes to the account.

## Password and recovery

- The password has at least 10 characters, does not contain the username and uses at least 4 different characters.
- The recovery code has 20 letters and digits, 100 bits. The game shows it once, after registration.
- With the username and the code the player sets a new password. All sessions end and a new code replaces the old one.
- Without password and code nobody opens the account, the operator included. There is no email to prove who asks.
- A changed password signs out all other devices. The list of devices ends single sessions or all others.
- Wrong names and wrong passwords get the same answer after the same time. Registration does tell that a name is taken, because the player has to pick another one.

| Action | Limit |
|---|---|
| Sign in | 30 per address and 10 failures per name in 15 minutes |
| Recover | 10 per address and 10 per name in 15 minutes |
| Register | 10 per address in 1 hour |
| Save | 120 per account in 1 hour, 512 KB each |

The counters lie in the database, so they hold across all server instances. A second limit of 600 calls per minute and address lives in the memory of each instance.

## Delete and export

- **Delete account** in the settings asks for the password. It removes the account, its save, its sessions and its reports at once, and the progress on the device. A backup of the database, or the restore window of your database company, holds the data until it expires.
- **Download my data** gives everything the server holds about the account as a JSON file.
- **Delete all progress** in the settings empties the device and signs out. The account keeps the story up to the last save.

## Known limits

- Two devices finish the same step without a connection: the join counts the money of the step once, and the first car once. The reward of a drive that both drove counts twice.
- When the answer to a save gets lost and another device saves before the first one tries again, money from that one save counts twice.
- A place or commute that one device deleted returns when the other device still has it.
- The token lies in the storage of the browser, not in a cookie. A script that runs on the page reads it. The Content-Security-Policy allows only scripts of our own site.
- Packed apps have another origin than the server. Build them with `VITE_API=https://your-site/api/v1` and allow `dd://app` (desktop), `https://localhost` (Android) and `capacitor://localhost` (iOS) in `DD_CORS_ORIGINS`. The server tests cover the origin check. No packed app has signed in yet.
- Children play too. Ask a lawyer about data of minors before you open registration to the public. We did not check the rules of any country.
