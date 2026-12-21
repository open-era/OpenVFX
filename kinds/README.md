# Kinds

A kind is a kind of look: a soft glow, expanding rings, a spray of particles, a fog layer. Every effect draws one,
whatever its subject: a lantern that breathes, a reactor core that pulses and a will-o'-wisp are all `glow`. A
search for a look finds the effects of its kind, and the members of one kind share parameter names, so a setting
made for one moves to another.

Each `kinds/<kind>.json` describes one look:

| Field | What it holds |
| --- | --- |
| `v` | 1 |
| `id` | The kind's id, the file name: lower case letters and digits |
| `title` | Its short plain name |
| `about` | One sentence: the kind and what it draws |
| `draws` | What it draws, without the name |
| `words` | Words that find it, beyond its id |
| `params` | The parameter names its members share, each with what it does. A name that is also a play option every effect takes (`intensity`, `opacity`, `speed`, `glow`) is served by that option where an effect has no parameter of its own for it |
| `modes` | Its usual modes, kebab case (`breathing`, `flicker-lamp`) |
| `lead` | The member effect that serves the kind best, or null when there is none yet |
| `not` | The neighbouring kinds it is easily taken for, each with how to tell them apart |

An effect names its look in `kind`. Its `objects` list identifies the parts that draw the subject rather than the surrounding effect.
