// Every game on the platform. The room server and the app both import this,
// so the catalog, player counts and rules can't drift between them.
import wordbirds from "./wordbirds/game.js"
import samepage from "./samepage/game.js"
import gameofwhat from "./gameofwhat/game.js"
import mrwhite from "./mrwhite/game.js"
import faker from "./faker/game.js"
import overboard from "./overboard/game.js"
import typecast from "./typecast/game.js"
import secretphrase from "./secretphrase/game.js"
import whatonearth from "./whatonearth/game.js"
import thingsinrings from "./thingsinrings/game.js"
import soclover from "./soclover/game.js"
import copycats from "./copycats/game.js"
import firsttoworst from "./firsttoworst/game.js"
import codenames from "./codenames/game.js"
import drawful from "./drawful/game.js"
import exquisitecorpse from "./exquisitecorpse/game.js"
import telestrations from "./telestrations/game.js"
import avalon from "./avalon/game.js"
import soundboard from "./soundboard/game.js"
import decrypto from "./decrypto/game.js"
import fishbowl from "./fishbowl/game.js"
import reversecharades from "./reversecharades/game.js"
import bananawars from "./bananawars/game.js"
import mindreader from "./mindreader/game.js"
import hearingvoices from "./hearingvoices/game.js"

export const GAMES = {
  [wordbirds.id]: wordbirds,
  [samepage.id]: samepage,
  [gameofwhat.id]: gameofwhat,
  [mrwhite.id]: mrwhite,
  [faker.id]: faker,
  [overboard.id]: overboard,
  [typecast.id]: typecast,
  [secretphrase.id]: secretphrase,
  [whatonearth.id]: whatonearth,
  [thingsinrings.id]: thingsinrings,
  [soclover.id]: soclover,
  [copycats.id]: copycats,
  [firsttoworst.id]: firsttoworst,
  [codenames.id]: codenames,
  [drawful.id]: drawful,
  [exquisitecorpse.id]: exquisitecorpse,
  [telestrations.id]: telestrations,
  [avalon.id]: avalon,
  [soundboard.id]: soundboard,
  [decrypto.id]: decrypto,
  [fishbowl.id]: fishbowl,
  [reversecharades.id]: reversecharades,
  [bananawars.id]: bananawars,
  [mindreader.id]: mindreader,
  [hearingvoices.id]: hearingvoices,
}
