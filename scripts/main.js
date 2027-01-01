// Mobile Tools v3 - client-side helper mod for Mindustry (build 146+)
// Quick bar on the HUD (drag it anywhere) + the full menu behind the "MT" button.

// BUILD TYPE: true in the owner's copy, false in the copy you hand to other people.
// Only the owner's copy can show the owner badge; the public copy has no way to turn it on.
var OWNER_BUILD = false;

// Plain names (no colors) that are always shown as the owner, even when the name has no room for a tag.
// "dark" matches "Dark" and "Dark (Laptop)" but not "Darkness".
var OWNER_NAMES = ["dark"];

var S = {
  // view
  turretRanges: false, enemyRanges: false, unitRanges: false, power: false,
  // help builders
  assist: false, targetId: -1, circle: true, orbit: 6, copyShoot: true, farReset: true, farTiles: 100, skipModUsers: true,
  // mining
  mine: false, mineMaxTiles: 70, helpTiles: 70, mineMatch: true, mineCircle: true, mineOrbit: 3, mineSpin: 85, mineTravel: 100, mineIdx: 0,
  // building
  rebuild: false, buildNav: true, lifo: false,
  // unit
  heal: false, healAt: 35, goCore: false, camFollow: false, speedIdx: 0, wantUnit: "", manualOverride: false,
  // anti grief
  grief: true, griefPublic: false, griefRebuild: false, griefAll: false, griefLevel: 1, griefMarks: true, griefLinks: true, ohno: false, ohnoCmd: "/ohno", ohnoGap: 0.5, vkAuto: false, vkMin: 8, griefConfig: true, danger: true, helpMove: 0, helpSpin: 85, helpTravel: 100,
  // squad (your own units)
  squadMode: "follow", squadForm: "circle", squadSpacing: 3, squadDist: 5, squadRadius: 25, squadShoot: false, squadVia: "game", squadOrbitR: 8, squadOrbitSpeed: 60, squadOrbitDir: 1,
  // misc
  perfMode: "auto", owner: false, helpTrusted: false, spotFly: false, chatSpots: true, markName: true, announce: false, barMin: false, monitor: false, coords: true, escortDist: 5, escortAngle: 150, tab: 0
};

var MARK = "\u200b\u200c";              // invisible name tag: 2 characters = 6 bytes
var OLD_MARK = "\u200b\u200c\u200b";   // tag from earlier versions (still recognised)
var OLD_OWNER_MARK = "\u2060\u200b\u2060";
var OWNER_MARK = "\u2060";               // owner flag: 1 character = 3 bytes
var PING = "\u200b\u200d\u200c\u200d";   // invisible chat ping that other Mobile Tools users recognise      // invisible tag added to your name so other Mobile Tools users can see you
var SPEEDS = [1, 1.5, 2, 3];
var HEAL_AT = [25, 35, 50, 70];
var ESCORT = [4, 6, 8, 10];
var MINE_DIST = [30, 45, 70, 120, 9999];
var HELP_DIST = [30, 70, 120, 9999];
var GRIEF_LEVELS = [[20, 10000, "Low"], [10, 10000, "Medium"], [5, 8000, "High"]];
var MINE_ITEMS = ["copper", "lead", "sand", "coal", "titanium", "beryllium", "tungsten"];
var MINE_CHOICES = ["auto"].concat(MINE_ITEMS);
var WALL_ITEMS = {beryllium: true, tungsten: true};

var healing = false, healInfo = "", lastManual = 0;
var holdV = new Packages.arc.math.geom.Vec2(), holdOn = false, holdUnit = null, holdMine = null, holdMineOn = false;
var orbitAngle = 0, lastReset = 0, shootSrc = null, ourPlan = null;
var matchTile = null, matchItem = null, matchTime = 0;
var autoItem = null, curItem = null, curItemAt = 0, mineInfo = "", infoAt = 0;
var fullSince = 0, lastTransfer = 0, blockedItem = null, blockedUntil = 0;
var oreTile = null, oreItem = null, oreRetryAt = 0, oreCache = {}, nearCache = {}, lastScan = 0;
var undoStack = [], griefLog = [], tally = {}, removed = [], flagged = {}, ignored = {};
var lastSwitch = 0, lastRebuildToast = 0, speedBase = {}, speedType = null, speedAt = 0;
var barRef = null, ensureAt = 0;
var statusCache = "", statusAt = 0, powerBad = [], powerAt = 0;
// performance: how often the heavier checks run (the cheap per-frame work stays per-frame)
var fr = 0, sqPhaseT = 0, assistSearchAt = 0, planAt = 0, planSize = -1, planNX = 0, planNY = 0, planKX = 0, planKY = 0, planHave = false;
var healRP = null, healRPAt = 0, rebuildAt = 0, oreVerAt = 0, rangeAt = 0, rangeList = [], profNs = 0, profFrames = 0, profMs = 0;
var chatSpots = [], lastTopLine = "", gotoPos = null, spotBtn = null, lastSpotTxt = "", spotAt = 0;
var lite = false, liteSince = 0, fpsOkSince = 0, perfAt = 0, profWorst = 0, profMax = 0, wallJob = null, wallRes = {}, rangeJob = null;
var holdFlags = {};
var cuts = [], cutNews = {}, relink = [], relinkAt = 0;
var HELP_MOVES = ["Circle them", "Hover beside them", "Follow behind them", "Stay still in build range", "Square", "Triangle", "Figure eight"];
var shapeDist = 0;
var griefPlanned = 0, griefCheckAt = 0; // removed blocks currently sitting in your build planner
var viewPos = null, viewCX = 0, viewCY = 0, viewTouch = false, viewTX = 0, viewTY = 0, viewVec = new Packages.arc.math.geom.Vec2();
var lastTexts = {}, textsSeen = 0, chatReadOk = null, pendingTexts = [];
var respawnPos = null, ownerSeen = {}, modSeen = {}, lastPing = 0, pingDue = 0, detectAt = 0, infoCache = "", infoAt2 = 0, worldStart = Time.millis();

// Explicit wrappers: Mindustry's Rhino can't pick between overloads when given a bare function
function mkCons(f){ return new Packages.arc.func.Cons({get: f}); }
function mkRun(f){ return new java.lang.Runnable({run: f}); }
function mkBoolc(f){ return new Packages.arc.func.Boolc({get: f}); }
function mkProv(f){ return new Packages.arc.func.Prov({get: f}); }
function mkFloatc(f){ return new Packages.arc.func.Floatc({get: f}); }
function mkBoolf(f){ return new Packages.arc.func.Boolf({get: f}); }
function eachOf(group, f){ group.each(mkCons(f)); }

function toast(msg){ Vars.ui.showInfoToast(msg, 3); }
function me(){ return Vars.player.unit(); }
function alive(){ return Vars.state.isGame() && !Vars.player.dead(); }
function sameTeam(p){ return p.team() == Vars.player.team(); }
function stripTags(str){ return String(str).split(OLD_OWNER_MARK).join("").split(OLD_MARK).join("").split(OWNER_MARK).join("").split(MARK).join(""); }
function dname(p){ return stripTags(Strings.stripColors(p.name)); }
function isOwnerName(p){
  var n = dname(p).toLowerCase();
  for(var i = 0; i < OWNER_NAMES.length; i++){
    var o = OWNER_NAMES[i];
    if(n == o || n.indexOf(o + " (") == 0 || n.indexOf(o + " [") == 0) return true;
  }
  return false;
}
function utf8Len(str){
  var n = 0;
  for(var i = 0; i < str.length; i++){
    var c = str.charCodeAt(i);
    if(c < 0x80) n += 1; else if(c < 0x800) n += 2; else if(c >= 0xD800 && c <= 0xDBFF){ n += 4; i++; } else n += 3;
  }
  return n;
}
function hiddenCount(name){
  var t = String(name), n = 0;
  for(var i = 0; i < t.length; i++){
    var c = t.charCodeAt(i);
    if(c == 0x200b || c == 0x200c || c == 0x200d || c == 0x2060 || c == 0xfeff) n++;
  }
  return n;
}
var nameTag = null; // what applyNameMark did: {ok, base, tag}
function isOwnerUser(p){ return ownerSeen[p.id] === true || String(p.name).indexOf(OWNER_MARK) >= 0 || isOwnerName(p); }
function isModUser(p){
  return modSeen[p.id] === true || String(p.name).indexOf(MARK) >= 0 || isOwnerName(p) || ignored[dname(p)] === true;
}
// trusted people: kept by plain lowercase name so they survive rejoining
var trustedNames = {};
function loadTrusted(){
  try{
    var t = String(Core.settings.getString("mt-trusted", "")).split("\n");
    for(var i = 0; i < t.length; i++) if(t[i].length > 0) trustedNames[t[i]] = true;
  }catch(err){}
}
function saveTrusted(){
  var out = [];
  for(var k in trustedNames) if(trustedNames[k] === true) out.push(k);
  Core.settings.put("mt-trusted", out.join("\n"));
}
function isTrusted(p){ return trustedNames[dname(p).toLowerCase()] === true; }
function saveMarked(){
  var out = [];
  for(var k in ignored) if(ignored[k] === true) out.push(k);
  Core.settings.put("mt-marked", out.join("\n"));
}

function applyNameMark(){
  try{
    var n = String(Core.settings.getString("name", ""));
    var base = stripTags(n);
    if(base.length == 0) return;
    var tag = MARK + ((S.owner && OWNER_BUILD) ? OWNER_MARK : "");
    var baseBytes = utf8Len(base), tagBytes = utf8Len(tag);
    var fits = baseBytes + tagBytes <= 40; // the server keeps 40 bytes of a name
    nameTag = {ok: fits, base: baseBytes, tag: tagBytes};
    var want = (S.markName && fits) ? base + tag : base;
    if(want != n){
      Core.settings.put("name", want);
      try{ Vars.player.name = want; }catch(err){}
    }
  }catch(err){ Log.err(err); }
}

function manualInput(){
  try{
    if(Core.input.isTouched()) return true;
    if(Math.abs(Core.input.axis(Binding.move_x)) > 0.1 || Math.abs(Core.input.axis(Binding.move_y)) > 0.1) return true;
  }catch(err){}
  return false;
}
function overridden(){ return S.manualOverride && Time.millis() - lastManual < 800; }

function chatAlert(msg){
  try{ Vars.ui.chatfrag.addMessage("[#b05050]AG[] [#c88a8a]" + msg + "[]"); }
  catch(err){ Vars.ui.showInfoToast("[scarlet]" + msg, 4); }
  try{ if(S.griefPublic && Vars.net.active()) Call.sendChatMessage("[AG] " + msg); }catch(err){}
}

function replaceMap(){
  return [
    [Blocks.conveyor, Blocks.titaniumConveyor],
    [Blocks.copperWall, Blocks.titaniumWall],
    [Blocks.copperWallLarge, Blocks.titaniumWallLarge],
    [Blocks.mechanicalDrill, Blocks.pneumaticDrill]
  ];
}

// ---------- speed boost ----------
function applySpeed(){
  try{
    var mult = SPEEDS[S.speedIdx];
    var t = alive() ? me().type : null;
    if(speedType != null && speedType != t){
      var b = speedBase[speedType.name];
      if(b != null) speedType.speed = b;
    }
    speedType = t;
    if(t == null) return;
    if(speedBase[t.name] == null) speedBase[t.name] = t.speed;
    t.speed = speedBase[t.name] * mult;
  }catch(err){}
}

// ---------- movement ----------
function moveToward(u, x, y, stop, mul){
  var d = Mathf.dst(u.x, u.y, x, y);
  if(d <= stop) return true;
  // with a travel speed set, fliers get that speed right away; movePref eases up to it and short trips never get there
  if(mul && u.type.flying){
    Tmp.v1.set(x, y).sub(u.x, u.y).setLength(u.speed() * mul * Mathf.clamp((d - stop) / 16, 0.25, 1));
    driveVel(u, Tmp.v1.x, Tmp.v1.y, x, y);
    return false;
  }
  Tmp.v1.set(x, y).sub(u.x, u.y).setLength(u.speed() * (mul || 1) * Mathf.clamp((d - stop) / 40, 0.15, 1));
  u.movePref(Tmp.v1);
  u.lookAt(x, y);
  return false;
}

// set the unit's velocity directly (smooth, no overshoot) and face a sensible direction
function driveVel(u, vx, vy, faceX, faceY){
  var sp = u.speed();
  var len = Math.sqrt(vx * vx + vy * vy);
  if(len > sp){ vx = vx / len * sp; vy = vy / len * sp; len = sp; }
  u.vel.set(vx, vy);
  if(u.type.omniMovement) u.lookAt(faceX, faceY);
  else if(len > 0.2) u.rotation = Mathf.angle(vx, vy);
}

// smooth circle around a point (works at any speed, no square corners)
function orbit(u, t, rt, spin){
  if(!u.type.flying){ moveToward(u, t.x, t.y, 60); return; }
  var r = (rt || S.orbit) * 8;
  var dx = u.x - t.x, dy = u.y - t.y;
  var d = Math.sqrt(dx * dx + dy * dy);
  if(d < 1){ dx = 1; dy = 0; d = 1; }
  var sp = spin ? u.speed() * spin : Math.min(u.speed() * 0.85, 6);
  var rad = Mathf.clamp((r - d) * 0.25, -sp, sp);
  var tvx = t.vel ? t.vel.x : 0, tvy = t.vel ? t.vel.y : 0;
  driveVel(u, -dy / d * sp + dx / d * rad + tvx, dx / d * sp + dy / d * rad + tvy, t.x, t.y);
}

// hover beside a unit at a safe distance (so we never push them)
function escort(u, t){
  var r = S.escortDist * 8;
  Tmp.v2.trns(S.escortAngle, r).add(t.x, t.y);
  var tvx = t.vel ? t.vel.x : 0, tvy = t.vel ? t.vel.y : 0;
  driveVel(u, (Tmp.v2.x - u.x) * 0.15 + tvx, (Tmp.v2.y - u.y) * 0.15 + tvy, t.x, t.y);
}

// fly a square, triangle or figure eight around the player
function shapeMove(u, t){
  if(!u.type.flying){ moveToward(u, t.x, t.y, 60); return; }
  var r = S.orbit * 8, sp = u.speed() * S.helpSpin / 100;
  shapeDist += sp * Time.delta;
  var x, y;
  if(S.helpMove == 6){
    var a = shapeDist / (r * 1.2);
    x = Math.sin(a) * r * 1.5; y = Math.sin(a) * Math.cos(a) * r * 1.5;
  }else{
    var sides = S.helpMove == 4 ? 4 : 3;
    var side = 2 * r * Math.sin(Math.PI / sides);
    var d = shapeDist % (side * sides);
    var i = Math.floor(d / side), f = d / side - i;
    var start = S.helpMove == 4 ? Math.PI / 4 : Math.PI / 2;
    var a0 = start + i * 2 * Math.PI / sides, a1 = start + (i + 1) * 2 * Math.PI / sides;
    x = (Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * f) * r;
    y = (Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * f) * r;
  }
  var tvx = t.vel ? t.vel.x : 0, tvy = t.vel ? t.vel.y : 0;
  driveVel(u, (t.x + x - u.x) * 0.2 + tvx, (t.y + y - u.y) * 0.2 + tvy, t.x, t.y);
}

// look at every core of my team and return the one nearest to a point
function coreNear(x, y){
  var cores = Vars.player.team().cores();
  var best = null, bd = 1e12;
  for(var i = 0; i < cores.size; i++){
    var c = cores.get(i);
    var d = Mathf.dst(c.x, c.y, x, y);
    if(d < bd){ bd = d; best = c; }
  }
  return best;
}

// how the unit moves around the player it is helping
function helpMove(u, t){
  var travel = S.helpTravel / 100;
  // still on the way to them: fly there at the travel speed, then start the pattern
  var ring = (S.helpMove == 0 || S.helpMove >= 4 ? S.orbit : S.escortDist) * 8;
  if(S.helpMove != 3 && Mathf.dst(u.x, u.y, t.x, t.y) > ring + 40){ moveToward(u, t.x, t.y, ring, travel); return; }
  if(S.helpMove == 0){ orbit(u, t, 0, S.helpSpin / 100); return; }
  if(S.helpMove == 1){ escort(u, t); return; }
  if(S.helpMove == 2){
    Tmp.v2.trns(t.rotation + 180, S.escortDist * 8).add(t.x, t.y);
    var tvx = t.vel ? t.vel.x : 0, tvy = t.vel ? t.vel.y : 0;
    driveVel(u, (Tmp.v2.x - u.x) * 0.15 + tvx, (Tmp.v2.y - u.y) * 0.15 + tvy, t.x, t.y);
    return;
  }
  if(S.helpMove >= 4){ shapeMove(u, t); return; }
  // stay still, only moving once they are far off
  if(moveToward(u, t.x, t.y, Vars.buildingRange - 60, travel)) u.vel.setZero();
}

// ---------- help builders ----------
// plans we copied from someone we were helping must not linger once the help is over
function dropCopied(u){
  if(assistCopied){
    try{ u.plans.clear(); }catch(err){}
    assistCopied = false;
    assistHold = false;
  }
}

function assistTick(u, core){
  if(!u.canBuild()) return false;
  assistInfo = "";
  var p = null;
  if(S.targetId != -1){
    p = Groups.player.getByID(S.targetId);
    if(p == null){ S.targetId = -1; toast("Target left, helping anyone"); }
    else if(!sameTeam(p)){ dropCopied(u); return false; } // only help players on your team
  }
  if(p == null){
    // keep the previous builder while they keep building (stops flip-flopping between players)
    if(lastTargetId != -1){
      var lp = Groups.player.getByID(lastTargetId);
      if(lp != null && !lp.dead() && sameTeam(lp) && !(S.skipModUsers && isModUser(lp)) && (!S.helpTrusted || isTrusted(lp)) &&
         u.dst(lp.unit()) <= S.helpTiles * 12 && !(ignoreUntil[lp.id] > Time.millis()) &&
         (lp.unit().activelyBuilding() || Time.millis() - lastBuildSeen < 4000)) p = lp;
    }
    if(p == null && Time.millis() - assistSearchAt >= 250){
      assistSearchAt = Time.millis();
      var best = 1e9;
      eachOf(Groups.player, q => {
        if(q == Vars.player || q.dead() || !sameTeam(q)) return;
        if(S.skipModUsers && isModUser(q)) return; // don't chase other Mobile Tools users
        if(S.helpTrusted && !isTrusted(q)) return; // only trusted people when that is switched on
        if(ignoreUntil[q.id] > Time.millis()) return;
        var qu = q.unit();
        if(!qu.activelyBuilding()) return;
        var d = u.dst(qu);
        if(d < best && d <= S.helpTiles * 8){ best = d; p = q; }
      });
      if(p != null) lastTargetId = p.id;
    }
  }
  if(p == null || p.dead()){ assistHold = false; dropCopied(u); return false; }

  var tu = p.unit();
  shootSrc = tu;

  // helped player is very far away: respawn at the core closest to THEM, if that is much nearer than I am
  if(S.farReset && Time.millis() - lastReset > 15000){
    var dFar = Mathf.dst(u.x, u.y, tu.x, tu.y);
    var tcore = coreNear(tu.x, tu.y);
    if(tcore != null && dFar > S.farTiles * 8 && Mathf.dst(tcore.x, tcore.y, tu.x, tu.y) < dFar - 160){
      lastReset = Time.millis();
      // same as tapping that core: respawns you there, wherever you are now
      toast("Respawning at core " + tcore.tileX() + "," + tcore.tileY() + " near " + dname(p));
      Call.buildingControlSelect(Vars.player, tcore);
      return true;
    }
  }

  var now2 = Time.millis();
  var plan = null;
  if(tu.activelyBuilding() && !(ignoreUntil[p.id] > now2)){
    plan = tu.buildPlan();
    // optional: help with the block they queued LAST instead of the one they are on
    if(S.lifo && tu.plans.size > 1){
      try{ plan = tu.plans.last(); }catch(err){}
    }
  }
  if(plan != null){
    lastBuildSeen = now2;
    // if they sit on the same block for 20s they cannot finish it (no resources, blocked...): give up on them for a while
    var key = plan.x + "," + plan.y + "," + (plan.block != null ? plan.block.id : -1);
    if(key != stuckPlanKey){ stuckPlanKey = key; stuckSince = now2; }
    else if(now2 - stuckSince > 20000){
      ignoreUntil[p.id] = now2 + 30000;
      stuckSince = now2; stuckPlanKey = "";
      assistHold = false; lastTargetId = -1;
      dropCopied(u);
      return false;
    }
    assistInfo = "helping";
    var cur = u.buildPlan();
    if(cur == null || cur.x != plan.x || cur.y != plan.y || cur.block != plan.block || cur.breaking != plan.breaking){
      u.plans.clear();
      u.plans.addFirst(plan.copy());
      assistCopied = true;
    }
    u.updateBuilding = true;
    var px = plan.drawx(), py = plan.drawy();
    var br = (u.type.buildRange > 0 ? u.type.buildRange : Vars.buildingRange) - 50;
    var reach = br - (S.helpMove == 0 || S.helpMove >= 4 ? S.orbit * (S.helpMove == 6 ? 1.5 : 1) : S.escortDist) * 8;
    if(S.helpMove != 3 && Mathf.dst(tu.x, tu.y, px, py) < reach){
      assistHold = false;
      helpMove(u, tu);
      return true;
    }
    // fly into build range once, then stop dead (only move again if they get well out of range)
    var dp = Mathf.dst(u.x, u.y, px, py);
    if(assistHold){ if(dp > br + 40) assistHold = false; }
    else if(dp < br) assistHold = true;
    if(assistHold){
      if(S.helpMove == 3){ u.vel.setZero(); return true; }
      // keep circling the block, small enough to stay in build range
      var rt = Math.max(2, Math.min(S.orbit, Math.floor((br - 24) / 8)));
      orbit(u, {x: px, y: py}, rt, S.helpSpin / 100);
      return true;
    }
    moveToward(u, px, py, br - 30, S.helpTravel / 100);
    return true;
  }
  assistHold = false;

  if(S.targetId != -1){
    if(S.mine && S.mineMatch && tu.mineTile != null){ dropCopied(u); return false; } // let auto mine join them
    helpMove(u, tu);
    return true;
  }
  // helping anyone: stay put for a few seconds when they pause, instead of rushing off to mine
  if(now2 - lastBuildSeen < 2500){ assistInfo = "waiting"; if(S.helpMove == 3) u.vel.setZero(); else helpMove(u, tu); return true; }
  dropCopied(u);
  return false;
}

// ---------- build planner: fly to what you queued ----------
var planHold = false, assistHold = false, assistCopied = false, lastBuildSeen = 0, lastTargetId = -1;
var plannerSkipUntil = 0, planKey = "", planSince = 0, stuckPlanKey = "", stuckSince = 0, ignoreUntil = {}, assistInfo = "";

function plannerTick(u){
  if(!u.canBuild()) return false;
  if(assistCopied) return false; // that plan belongs to the person we were helping
  var now = Time.millis();
  if(now < plannerSkipUntil) return false;
  var qsz = u.plans.size;
  if(qsz == 0){ planHold = false; planHave = false; return false; }
  if(ourPlan != null){
    var first = u.buildPlan();
    if(first != null && first.x == ourPlan.x && first.y == ourPlan.y) return false; // rebuild handles its own
  }
  if(manualInput()) return false; // you are steering
  u.updateBuilding = true;
  var br = (u.type.buildRange > 0 ? u.type.buildRange : Vars.buildingRange) - 50;
  // The game keeps shuffling the queue, so look at all queued plans. That scan is only
  // redone a few times a second (or when the queue size changes); distances are cheap each frame.
  if(!planHave || now - planAt > 150 || qsz != planSize){
    planAt = now; planSize = qsz;
    var n = Math.min(qsz, 60);
    var near = null, nd0 = 1e9;
    for(var i = 0; i < n; i++){
      var pl = u.plans.get(i);
      var d0 = Mathf.dst(u.x, u.y, pl.drawx(), pl.drawy());
      if(d0 < nd0){ nd0 = d0; near = pl; }
    }
    planNX = near.drawx(); planNY = near.drawy(); planKX = near.x; planKY = near.y; planHave = true;
  }
  var nd = Mathf.dst(u.x, u.y, planNX, planNY);
  // Once something is in build range: stop dead and stay put. Only start moving again
  // when nothing is within range any more (the extra 40 stops it flip-flopping at the edge).
  if(planHold){ if(nd > br + 40) planHold = false; }
  else if(nd < br) planHold = true;
  var pk = qsz + ":" + planKX + "," + planKY;
  if(pk != planKey){ planKey = pk; planSince = now; }
  else if(planHold && now - planSince > 15000){
    // nothing has changed for 15s: the plan cannot be finished, so stop waiting for it
    plannerSkipUntil = now + 20000;
    planHold = false; planKey = "";
    return false;
  }
  if(planHold){
    u.vel.setZero();
    return true;
  }
  moveToward(u, planNX, planNY, br - 30);
  return true;
}

// ---------- rebuild destroyed / removed blocks ----------
// fly toward a spot until it is in build range, then stop dead and stay put.
// It only starts moving again if the spot ends up well out of range (the extra 40 stops it flip-flopping).
function approachAndStop(u, x, y, br, key){
  var d = Mathf.dst(u.x, u.y, x, y);
  if(holdFlags[key]){ if(d > br + 40) holdFlags[key] = false; }
  else if(d < br) holdFlags[key] = true;
  if(holdFlags[key]){ u.vel.setZero(); return true; }
  moveToward(u, x, y, br - 30);
  return false;
}

function rebuildTick(u){
  if(!u.canBuild()) return false;
  var q = u.team.data().plans;
  var cur = u.buildPlan();
  if(cur == null){
    if(q.size == 0) return false;
    var nowR = Time.millis();
    if(nowR - rebuildAt < 250) return true;
    rebuildAt = nowR;
    var bp = q.first();
    var t = Vars.world.tile(bp.x, bp.y);
    var blk = Vars.content.block(bp.block);
    if(t != null && t.block().id == bp.block){
      q.removeFirst();
    }else if(Build.validPlace(blk, u.team, bp.x, bp.y, bp.rotation)){
      ourPlan = new BuildPlan(bp.x, bp.y, bp.rotation, blk, bp.config);
      holdFlags["rebuild"] = false;
      u.addBuild(ourPlan);
      q.addLast(q.removeFirst());
    }else{
      q.addLast(q.removeFirst());
    }
    return true;
  }
  if(ourPlan == null || cur.x != ourPlan.x || cur.y != ourPlan.y) return false;
  u.updateBuilding = true;
  approachAndStop(u, cur.drawx(), cur.drawy(), Vars.buildingRange - 60, "rebuild");
  return true;
}

// ---------- removed blocks -> build planner ----------
function isBuilt(r){
  var t = Vars.world.tile(r.x, r.y);
  if(t == null || t.block() != r.block || t.build == null) return false;
  if(t.build.tileX() != r.x || t.build.tileY() != r.y) return false;
  return !r.block.rotate || t.build.rotation == r.rot;
}

// marks every record as built / planned / missing
function checkRemoved(){
  var planned = {};
  if(alive()){
    var q = me().plans;
    for(var i = 0; i < q.size; i++){
      var pl = q.get(i);
      if(!pl.breaking && pl.block != null) planned[pl.x + "," + pl.y + "," + pl.block.id] = true;
    }
  }
  var now = Time.millis();
  griefPlanned = 0;
  for(var k = 0; k < removed.length; k++){
    var r = removed[k];
    var built = isBuilt(r);
    if(built && !r.done) r.doneAt = now;
    r.done = built;
    r.planned = !built && planned[r.x + "," + r.y + "," + r.block.id] == true;
    if(r.planned) griefPlanned++;
  }
}

function griefCounts(){
  checkRemoved();
  var c = {built: 0, planned: 0, missing: 0};
  for(var i = 0; i < removed.length; i++) c[removed[i].done ? "built" : removed[i].planned ? "planned" : "missing"]++;
  return c;
}

// puts every block in the list that isn't built or planned into the game's build planner.
// auto = only ones never queued before, so plans you cancel stay cancelled
function queueRebuild(list, auto){
  if(!alive() || !me().canBuild()) return 0;
  var u = me();
  dropCopied(u);
  checkRemoved();
  var n = 0;
  for(var i = 0; i < list.length; i++){
    var r = list[i];
    if(r.done || r.planned || (auto && r.sent)) continue;
    u.addBuild(new BuildPlan(r.x, r.y, r.rot, r.block, r.cfg));
    r.sent = true; r.planned = true; n++;
  }
  if(n > 0){ griefPlanned += n; u.updateBuilding = true; ourPlan = null; plannerSkipUntil = 0; vkCheck(); }
  return n;
}

function cancelRebuild(){
  if(alive()){
    checkRemoved();
    var u = me(), drop = [];
    for(var i = 0; i < u.plans.size; i++){
      var pl = u.plans.get(i);
      for(var k = 0; k < removed.length; k++){
        var r = removed[k];
        if(r.planned && !pl.breaking && pl.x == r.x && pl.y == r.y && pl.block == r.block){ drop.push(pl); break; }
      }
    }
    for(var j = 0; j < drop.length; j++) u.plans.remove(drop[j], true);
    checkRemoved();
  }
  griefPlanned = 0;
}

// boxes on the map: red = missing, yellow = in build planner, green = built (for 10s)
function drawGrief(){
  if(!S.griefMarks || !Vars.state.isGame() || (removed.length == 0 && cuts.length == 0)) return;
  var now = Time.millis();
  Draw.z(Layer.overlayUI);
  Lines.stroke(1.2);
  for(var i = 0; i < removed.length; i++){
    var r = removed[i];
    if(r.done && !(now - r.doneAt < 10000)) continue;
    Draw.color(r.done ? Color.green : r.planned ? Color.yellow : Color.scarlet, 0.9);
    Lines.square(r.x * 8 + r.block.offset, r.y * 8 + r.block.offset, r.block.size * 4);
  }
  Draw.color(Color.orange, 0.9);
  for(var j = 0; j < cuts.length; j++){
    if(!stillCut(cuts[j])) continue;
    var a = Vars.world.build(cuts[j].x, cuts[j].y), o = Vars.world.build(cuts[j].pos);
    Lines.line(a.x, a.y, o.x, o.y);
  }
  Draw.reset();
}

// ---------- heal: go to a repair point (or the core) when low on health ----------
function healTick(u, core){
  if(u.health < u.maxHealth * (S.healAt / 100)) healing = true;
  else if(u.health > u.maxHealth * 0.9) healing = false;
  if(!healing) return false;
  var nowH = Time.millis();
  if(nowH - healRPAt > 1000){
    healRPAt = nowH; healRP = null;
    try{ healRP = Geometry.findClosest(u.x, u.y, Vars.indexer.getFlagged(u.team, BlockFlag.repair)); }catch(err){}
  }
  var rp = healRP;
  var tx, ty;
  if(rp != null){ tx = rp.x; ty = rp.y; healInfo = "repair point"; }
  else if(core != null){ tx = core.x; ty = core.y; healInfo = "core (no repair point)"; }
  else return false;
  moveToward(u, tx, ty, 24);
  return true;
}

// ---------- auto mine ----------
function minerToCopy(u){
  var pl = S.targetId != -1 ? Groups.player.getByID(S.targetId) : null;
  if(pl != null && !pl.dead() && sameTeam(pl) && pl.unit().mineTile != null) return pl.unit();
  if(S.targetId != -1) return null;
  var best = null, bd = 1e9;
  eachOf(Groups.player, q => {
    if(q == Vars.player || q.dead() || !sameTeam(q)) return;
    if(S.skipModUsers && isModUser(q)) return;
    var qu = q.unit();
    if(qu.mineTile == null) return;
    var d = u.dst(qu);
    if(d < bd){ bd = d; best = qu; }
  });
  return best;
}

function matching(){ return S.mineMatch && matchTile != null && Time.millis() - matchTime < 15000; }
function isBlocked(i){ return i == blockedItem && Time.millis() < blockedUntil; }

// what this unit would get from mining this tile (floor ore or wall ore), as the game itself decides
function mineResult(u, t){
  if(t == null) return null;
  try{ return u.getMineResult(t); }catch(err){}
  if(t.block() == Blocks.air) return t.drop();
  return (u.type.mineWalls === true) ? t.wallDrop() : null;
}
function oreOk(t, item){ return t != null && mineResult(me(), t) == item; }

// wall ores (beryllium, tungsten): looked for a few columns per frame so it never freezes the game.
// Returns the last finished result; a new scan is started when the old one is stale.
var WALL_R = 32;
function scanWallOre(u, item, ox, oy){
  var key = u.type.name + ":" + item.name + ":" + Math.floor(ox / 64) + "," + Math.floor(oy / 64);
  var now = Time.millis();
  var r = wallRes[key];
  if(r != null && now - r.t < 10000) return r.tile;
  if(wallJob == null){
    var cx = Math.floor(ox / 8), cy = Math.floor(oy / 8);
    wallJob = {key: key, u: u, item: item, cx: cx, cy: cy, x: cx - WALL_R, best: null, bd: 1e9};
  }
  return r != null ? r.tile : null;
}
function scanTick(){
  if(wallJob == null) return;
  var j = wallJob, budget = lite ? 250 : 600;
  var u = j.u;
  if(!u.isValid()){ wallJob = null; return; }
  while(budget > 0 && j.x <= j.cx + WALL_R){
    for(var y = j.cy - WALL_R; y <= j.cy + WALL_R; y++){
      var t = Vars.world.tile(j.x, y);
      budget--;
      if(t == null || t.block() == Blocks.air) continue;
      if(mineResult(u, t) != j.item) continue;
      var d = (j.x - j.cx) * (j.x - j.cx) + (y - j.cy) * (y - j.cy);
      if(d < j.bd){ j.bd = d; j.best = t; }
    }
    j.x++;
  }
  if(j.x > j.cx + WALL_R){ wallRes[j.key] = {t: Time.millis(), tile: j.best}; wallJob = null; }
}

function findOre(u, item, ox, oy, fromCore){
  var t = null;
  try{
    t = fromCore ? Vars.indexer.findClosestOre(ox, oy, item) : Vars.indexer.findClosestOre(u, item);
  }catch(err){}
  if(t != null && mineResult(u, t) == item) return t;
  if(u.type.mineWalls === true && WALL_ITEMS[item.name]) return scanWallOre(u, item, ox, oy);
  return null;
}

function hasOreFor(u, item){
  var key = u.type.name + ":" + item.name;
  var now = Time.millis();
  var c = oreCache[key];
  if(c != null && now - c.t < 4000) return c.v;
  var v = false;
  if(u.type.mineFloor !== false){ try{ v = Vars.indexer.hasOre(item); }catch(err){} }
  if(!v && u.type.mineWalls === true && WALL_ITEMS[item.name]) v = scanWallOre(u, item, u.x, u.y) != null;
  if(!v && wallJob != null) return v; // a scan is still running: don't remember a not-yet-known answer
  oreCache[key] = {t: now, v: v};
  return v;
}

// is there ore of this kind within the allowed distance of the core?
function oreNear(u, item, core){
  var key = u.type.name + ":" + item.name;
  var now = Time.millis();
  var c = nearCache[key];
  if(c != null && now - c.t < 4000) return c.v;
  var v = false;
  try{
    var t = findOre(u, item, core.x, core.y, true);
    if(t != null && Mathf.dst(core.x, core.y, t.worldx(), t.worldy()) <= S.mineMaxTiles * 8) v = true;
  }catch(err){}
  if(!v && wallJob != null) return v;
  nearCache[key] = {t: now, v: v};
  return v;
}

function chooseItem(u, core){
  if(S.mineMatch){
    var mu = minerToCopy(u);
    if(mu != null){
      var mt = mu.mineTile;
      var mi = mineResult(mu, mt);
      if(mi != null && u.canMine(mi)){ matchTile = mt; matchItem = mi; matchTime = Time.millis(); return mi; }
    }else if(matching() && matchItem != null && u.canMine(matchItem)){
      return matchItem;
    }
  }
  var want = MINE_CHOICES[S.mineIdx];
  if(want == "auto"){
    // keep mining what we are already carrying / already chose
    if(u.stack.amount > 0 && u.stack.item != null && u.canMine(u.stack.item) && !isBlocked(u.stack.item)){ autoItem = u.stack.item; return autoItem; }
    if(autoItem != null && u.canMine(autoItem) && oreNear(u, autoItem, core) && !isBlocked(autoItem) && core.items.get(autoItem) < core.storageCapacity * 0.97) return autoItem;
  }else{
    var it = Vars.content.item(want);
    if(it != null && u.canMine(it)) return it;
    mineInfo = "this unit can't mine " + want;
    return null;
  }
  var best = null, amt = 1e9;
  for(var n = 0; n < MINE_ITEMS.length; n++){
    var i = Vars.content.item(MINE_ITEMS[n]);
    if(i == null || !u.canMine(i) || !oreNear(u, i, core) || isBlocked(i) || core.items.get(i) >= core.storageCapacity * 0.97) continue;
    var a = core.items.get(i);
    if(a < amt){ amt = a; best = i; }
  }
  if(best == null) mineInfo = "nothing to mine: no ore within " + S.mineMaxTiles + " tiles of the core, or the core is full";
  autoItem = best;
  return best;
}

function pickItem(u, core){
  var now = Time.millis();
  if(now - curItemAt < 400) return curItem;
  curItem = chooseItem(u, core);
  curItemAt = now;
  return curItem;
}

function minableNow(){
  if(!alive()) return "";
  var u = me(), out = [];
  for(var n = 0; n < MINE_ITEMS.length; n++){
    var i = Vars.content.item(MINE_ITEMS[n]);
    if(i != null && u.canMine(i) && hasOreFor(u, i)) out.push(i.name);
  }
  return out.length ? out.join(", ") : "nothing on this map";
}

var lastMineMax = 0;
function mineTick(u, core){
  if(lastMineMax != S.mineMaxTiles){ lastMineMax = S.mineMaxTiles; nearCache = {}; oreTile = null; oreRetryAt = 0; curItemAt = 0; }
  if(core == null || u.type.mineTier < 0) return false;
  var item = pickItem(u, core);
  if(item == null) return false;
  var now = Time.millis();
  var upd = now - infoAt > 300;
  if(upd) infoAt = now;
  var cap = u.type.itemCapacity;
  // units that cannot carry anything (e.g. Erekir core units) deliver straight into the core while it is close
  var direct = cap <= 0;
  var full = !direct && (u.stack.amount >= cap || (u.stack.amount > 0 && u.stack.item != item));
  if(full){
    u.mineTile = null;
    var held = u.stack.item;
    if(upd) mineInfo = "deliver " + (held != null ? held.name : "?") + " " + u.stack.amount + "/" + cap;
    // drop off from as far away as the game allows (small margin for lag)
    var dropRange = Vars.itemTransferRange - 16;
    if(u.within(core, dropRange)){
      if(fullSince == 0) fullSince = now;
      if(upd) mineInfo += " core " + (held != null ? core.items.get(held) : 0) + "/" + core.storageCapacity;
      if(now - lastTransfer > 300){
        Call.transferInventory(Vars.player, core);
        lastTransfer = now;
        autoItem = null;
        curItemAt = 0;
      }
      if(now - fullSince > 3000){
        // the core is not taking it: skip this item for a minute and clear the stack
        blockedItem = held; blockedUntil = now + 60000;
        try{ Call.dropItem(Vars.player, 0); }catch(err){}
        u.clearItem();
        fullSince = 0;
        curItemAt = 0;
        toast("Core won't take " + (held != null ? held.name : "items") + ", switching");
      }
    }else{
      fullSince = 0;
      moveToward(u, core.x, core.y, dropRange - 4, S.mineTravel / 100);
    }
    return true;
  }
  fullSince = 0;
  var recheck = now - oreVerAt > 300;
  if(recheck){
    oreVerAt = now;
    if(u.mineTile != null && !oreOk(u.mineTile, item)){ u.mineTile = null; oreTile = null; }
  }
  if(matching() && item == matchItem){
    oreTile = matchTile; oreItem = item;
  }else if(oreTile == null || oreItem != item || (recheck && !oreOk(oreTile, item))){
    oreTile = null;
    if(now >= oreRetryAt){
      oreTile = findOre(u, item, core.x, core.y, true);
      if(oreTile != null && Mathf.dst(core.x, core.y, oreTile.worldx(), oreTile.worldy()) > S.mineMaxTiles * 8) oreTile = null;
      oreItem = item;
      if(oreTile == null) oreRetryAt = now + 1500;
    }
  }
  if(oreTile == null){ if(upd) mineInfo = item.name + " no ore within " + S.mineMaxTiles + " tiles of the core"; return false; }
  var ox = oreTile.worldx(), oy = oreTile.worldy();
  var range = u.type.mineRange;

  if(direct){
    var dx = ox - core.x, dy = oy - core.y, dd = Math.sqrt(dx * dx + dy * dy);
    var stand = Math.max(0, Math.min(dd - (range - 30), Vars.mineTransferRange - 30));
    if(dd - stand > range - 10){
      if(upd) mineInfo = item.name + " ore is too far from the core";
      u.mineTile = null;
      return false;
    }
    var sx = dd > 0 ? core.x + dx / dd * stand : core.x, sy = dd > 0 ? core.y + dy / dd * stand : core.y;
    if(u.within(ox, oy, range - 10) && u.within(core, Vars.mineTransferRange - 10)){
      u.mineTile = oreTile;
      if(upd) mineInfo = item.name + " mining (direct to core)";
    }else{
      u.mineTile = null;
      moveToward(u, sx, sy, 8, S.mineTravel / 100);
      if(upd) mineInfo = item.name + " going";
    }
    return true;
  }

  var inRange = u.within(ox, oy, range - 10);
  if(upd) mineInfo = item.name + " " + u.stack.amount + "/" + cap + (inRange ? " mining " : " going ") + Math.round(Mathf.dst(u.x, u.y, ox, oy) / 8) + "t";
  if(inRange){
    u.mineTile = oreTile;
    if(S.mineCircle && u.type.flying) orbit(u, {x: ox, y: oy}, S.mineOrbit, S.mineSpin / 100);
  }else{
    u.mineTile = null;
    moveToward(u, ox, oy, range - 30, S.mineTravel / 100);
  }
  return true;
}

// ---------- unit switcher ----------
function unitSwitchTick(){
  if(S.wantUnit == "") return;
  var now = Time.millis();
  if(now - lastSwitch < 1500) return;
  var u = me();
  if(u.type.name == S.wantUnit) return;
  var best = null, bd = 1e9;
  eachOf(Groups.unit, q => {
    if(q.team != Vars.player.team() || q.type.name != S.wantUnit || q.isPlayer() || !q.isValid()) return;
    if(q.type.playerControllable === false) return;
    var d = u.dst(q);
    if(d < bd){ bd = d; best = q; }
  });
  lastSwitch = now;
  if(best == null) return;
  Call.unitControl(Vars.player, best);
  toast("Switching to " + S.wantUnit);
}

// ---------- finding other Mobile Tools users ----------
function detectTick(){
  var now = Time.millis();
  if(now - detectAt < (lite ? 3000 : 1000)) return;
  detectAt = now;
  eachOf(Groups.player, q => {
    if(q == Vars.player) return;
    try{
      var lt = String(q.lastText);
      if(lt.indexOf(PING) >= 0){
        modSeen[q.id] = true;
        if(lt.indexOf(OWNER_MARK) >= 0) ownerSeen[q.id] = true; else delete ownerSeen[q.id];
      }
      else if(lt.length > 0 && lastTexts[q.id] !== lt){
        var firstLook = lastTexts[q.id] === undefined; // the message that was already there when we joined
        lastTexts[q.id] = lt;
        if(!firstLook){
          textsSeen++;
          if(S.chatSpots) pendingTexts.push(dname(q) + ": " + lt);
        }
      }
    }catch(err){}
  });
  // read the coordinates here, outside the game's callback, so a problem can never reach the connection
  if(pendingTexts.length > 0){
    var pt = pendingTexts; pendingTexts = [];
    for(var pi = 0; pi < pt.length; pi++){ try{ addSpots(pt[pi]); }catch(err){ Log.err(err); } }
  }
  try{
    var msgs = Packages.arc.util.Reflect.get(Vars.ui.chatfrag, "messages");
    chatScan(msgs);
    chatReadOk = true;
    for(var i = msgs.size - 1; i >= Math.max(0, msgs.size - 40); i--){
      var line = String(msgs.get(i));
      if(line.indexOf(PING) >= 0) msgs.remove(line);
    }
  }catch(err){ chatReadOk = false; }
  if(S.announce && pingDue > 0 && now >= pingDue && Vars.net.active()){
    pingDue = 0;
    lastPing = now;
    try{ Call.sendChatMessage((S.owner && OWNER_BUILD) ? PING + OWNER_MARK : PING); }catch(err){}
  }
}

// ---------- keep the quick bar on screen ----------
// Some servers/mods rebuild the HUD, which silently drops our bar. Re-attach it if that happens.
function ensureBar(){
  var now = Time.millis();
  if(now - ensureAt < 1000 || barRef == null) return;
  ensureAt = now;
  try{
    var g = Vars.ui.hudGroup;
    if(barRef.parent != g) g.addChild(barRef);
    else if(barRef.getZIndex() < g.getChildren().size - 1) barRef.toFront();
  }catch(err){}
}

// ---------- tap the map to see its coordinates ----------
var tapDown = false, tapSX = 0, tapSY = 0, tapT = 0, coordMark = null;
function coordTick(){
  if(!S.coords && sqTapMode == null){ tapDown = false; return; }
  if(Core.input.justTouched()){
    var onUi = false;
    try{ onUi = Core.scene.hasMouse(); }catch(err){}
    tapDown = !onUi;
    tapSX = Core.input.mouseX(); tapSY = Core.input.mouseY(); tapT = Time.millis();
  }
  if(tapDown && !Core.input.isTouched()){
    tapDown = false;
    if(Time.millis() - tapT < 500 && Math.abs(Core.input.mouseX() - tapSX) + Math.abs(Core.input.mouseY() - tapSY) < 20){
      var w = Core.input.mouseWorld(tapSX, tapSY);
      if(sqTapMode != null){ sqTap(w.x, w.y); return; }
      var tx = Math.round(w.x / 8), ty = Math.round(w.y / 8);
      var what = "";
      try{
        var t = Vars.world.tile(tx, ty);
        if(t != null) what = "  [lightgray]" + (t.block() != Blocks.air ? t.block().localizedName : t.floor().localizedName);
      }catch(err){}
      Vars.ui.showInfoToast("[accent]" + tx + ", " + ty + what, 2.5);
      coordMark = {x: tx * 8, y: ty * 8, until: Time.millis() + 2500};
    }
  }
}

// ---------- squad: command your own units (ported from Mobile Tools+) ----------
var SQ_FORMS = ["circle", "line", "wedge", "grid", "column"];
var sqPhase = 0, sqOrder = [], sqCtl = {}, sqPend = [], sqTapMode = null, sqMoveTarget = null, sqAtk = null, sqAtkUntil = 0, sqWarned = false;
var CmdAI = null, LogicAIc = null, BuildingC = null;
try{
  CmdAI = Packages.mindustry.ai.types.CommandAI;
  LogicAIc = Packages.mindustry.ai.types.LogicAI;
  BuildingC = Packages.mindustry.gen.Building;
}catch(err){}

function sqSave(){
  try{
    Core.settings.put("mt-squad", "" + JSON.stringify({squadForm: S.squadForm, squadSpacing: S.squadSpacing, squadDist: S.squadDist, squadRadius: S.squadRadius, squadShoot: S.squadShoot, squadVia: S.squadVia, squadOrbitR: S.squadOrbitR, squadOrbitSpeed: S.squadOrbitSpeed, squadOrbitDir: S.squadOrbitDir}));
  }catch(err){}
}
function sqDead(u){ try{ return typeof u.dead === "function" ? u.dead() : !!u.dead; }catch(err){ return false; } }
function sqIsClient(){ return Vars.net.client(); }
function sqFail(e){ Log.err("[MobileTools] squad command failed: " + e); if(!sqWarned){ sqWarned = true; toast("[scarlet]Squad command failed (see log)", 4); } }
function sqIsCmdAI(u){ try{ return CmdAI != null && u.controller() instanceof CmdAI; }catch(err){ return false; } }

function sqCanSelect(u){
  try{
    return u != null && u.isValid() && !sqDead(u) && u.team.id == Vars.player.team().id && !u.isPlayer() && !(LogicAIc != null && u.controller() instanceof LogicAIc);
  }catch(err){ return false; }
}
function sqAdopt(u){
  if(sqCtl[u.id]) return sqCtl[u.id];
  var c = {u: u, hold: null, sx: null, sy: null, t0: 0, tk: null, t1: 0};
  // in single player / hosting we can switch the unit into Command mode ourselves
  try{ if(!sqIsClient() && CmdAI != null && !sqIsCmdAI(u)) u.controller(new CmdAI()); }catch(err){ sqFail("switch to command mode: " + err); }
  sqCtl[u.id] = c;
  return c;
}
function sqAdd(u){
  if(sqCtl[u.id] || !sqCanSelect(u)) return false;
  sqAdopt(u); sqOrder.push(u.id);
  return true;
}
function sqRemove(id){
  var i = sqOrder.indexOf(id);
  if(i >= 0) sqOrder.splice(i, 1);
  delete sqCtl[id];
}
function sqClear(){ while(sqOrder.length) sqRemove(sqOrder[0]); sqMoveTarget = null; sqAtk = null; }
function sqToggle(u){ if(sqCtl[u.id]) sqRemove(u.id); else sqAdd(u); }
function sqPrune(){
  for(var i = sqOrder.length - 1; i >= 0; i--){
    var c = sqCtl[sqOrder[i]];
    if(!c || !c.u.isValid() || c.u.team.id != Vars.player.team().id){
      if(c) delete sqCtl[sqOrder[i]];
      sqOrder.splice(i, 1);
    }
  }
}
function sqSelNearby(){
  if(!alive()) return;
  var pu = me(), r = S.squadRadius * 8, n = 0;
  eachOf(Groups.unit, u => { if(sqCanSelect(u) && Mathf.dst(u.x, u.y, pu.x, pu.y) <= r && sqAdd(u)) n++; });
  toast("Selected " + n + " unit(s), total " + sqOrder.length);
}
// copy the units picked in the game's own Command mode
function sqSync(){
  var n = 0;
  try{
    var sel = Vars.control.input.selectedUnits;
    for(var i = 0; i < sel.size; i++) if(sqAdd(sel.get(i))) n++;
  }catch(err){ toast("[scarlet]Couldn't read the Command mode selection"); return; }
  toast("Took " + n + " unit(s) from Command mode, total " + sqOrder.length);
}

// formation slots (offset from the middle, world units)
function sqSlot(i, n, rot){
  var sp = S.squadSpacing * 8, fd = S.squadDist * 8, x = 0, y = 0;
  switch(S.squadForm){
    case "line": x = -fd; y = (i - (n - 1) / 2) * sp; break;
    case "column": x = -fd - i * sp; y = 0; break;
    case "wedge": { var row = Math.floor((1 + Math.sqrt(1 + 8 * i)) / 2) - 1; var first = row * (row + 1) / 2; var k = i - first; x = -fd - row * sp; y = (k - row / 2) * sp; break; }
    case "grid": { var cols = Math.max(1, Math.ceil(Math.sqrt(n))); x = -fd - Math.floor(i / cols) * sp; y = (i % cols - (cols - 1) / 2) * sp; break; }
    default: { var r = Math.max(fd, sp * n / (2 * Math.PI)); var a = i * 360 / n; x = Mathf.cosDeg(a) * r; y = Mathf.sinDeg(a) * r; }
  }
  Tmp.v1.set(x, y).rotate(rot);
  return [Tmp.v1.x, Tmp.v1.y];
}

// commands are queued during the tick, then sent through the game's own Command mode
function sqCmdPos(c, x, y){
  var now = Time.millis();
  if(c.sx != null && now - c.t0 < 300) return;
  if(c.sx != null && Mathf.dst(c.sx, c.sy, x, y) < 10 && now - c.t0 < 1500) return;
  c.sx = x; c.sy = y; c.t0 = now; c.tk = null;
  sqPend.push({c: c, x: x, y: y, t: null});
}
function sqCmdAttack(c, tgt){
  var now = Time.millis();
  var isB = BuildingC != null && tgt instanceof BuildingC;
  var key = (isB ? "b" : "u") + (isB ? tgt.pos() : tgt.id);
  if(c.tk === key && now - c.t1 < 1500) return;
  c.tk = key; c.t1 = now; c.sx = null;
  sqPend.push({c: c, x: tgt.getX(), y: tgt.getY(), t: tgt});
}
// world position -> the screen position the game's own input turns back into that spot
function sqScreenOf(x, y){
  var cam = Core.camera, W = Core.graphics.getWidth(), H = Core.graphics.getHeight();
  var sx = ((x - cam.position.x) / cam.width + 0.5) * W, syUp = ((y - cam.position.y) / cam.height + 0.5) * H;
  var w = Core.input.mouseWorld(sx, syUp);
  if(Mathf.dst(w.x, w.y, x, y) < 6) return [sx, syUp];
  return [sx, H - syUp];
}
function sqDirect(it){
  try{
    if(it.t){
      var isB = BuildingC != null && it.t instanceof BuildingC;
      Call.commandUnits(Vars.player, [it.c.u.id], isB ? it.t : null, isB ? null : it.t, null);
    }else if(!sqIsClient() && sqIsCmdAI(it.c.u)) it.c.u.controller().commandPosition(new Packages.arc.math.geom.Vec2(it.x, it.y));
    else Call.commandUnits(Vars.player, [it.c.u.id], null, null, new Packages.arc.math.geom.Vec2(it.x, it.y));
  }catch(err){ sqFail(err); }
}
function sqFlush(){
  if(!sqPend.length) return;
  var list = sqPend; sqPend = [];
  if(S.squadVia == "game"){
    var inp = Vars.control.input, oldSel = null, oldMode = false;
    try{
      oldSel = new Packages.arc.struct.Seq(inp.selectedUnits); oldMode = inp.commandMode;
      inp.commandMode = true;
      for(var i = 0; i < list.length; i++){
        var it = list[i]; if(!it.c.u.isValid()) continue;
        inp.selectedUnits.clear(); inp.selectedUnits.add(it.c.u);
        var sp = sqScreenOf(it.x, it.y);
        inp.commandTap(sp[0], sp[1]);
      }
      inp.selectedUnits.set(oldSel); inp.commandMode = oldMode;
      return;
    }catch(err){
      try{ if(oldSel) inp.selectedUnits.set(oldSel); inp.commandMode = oldMode; }catch(x){}
      sqFail("game command tap: " + err);
      S.squadVia = "direct"; sqSave(); toast("[scarlet]Game click method failed, switched to direct commands", 4);
    }
  }
  for(var j = 0; j < list.length; j++) sqDirect(list[j]);
}

function squadTick(){
  if(sqOrder.length == 0 || !alive()) return;
  sqPrune();
  var n = sqOrder.length;
  if(n == 0) return;
  var pu = me(), px = pu.x, py = pu.y, rot = pu.rotation;
  var now = Time.millis();
  var cx = px, cy = py;
  if(S.squadMode == "move" && sqMoveTarget){ cx = sqMoveTarget.x; cy = sqMoveTarget.y; }
  if(S.squadMode == "orbit"){
    var dtm = sqPhaseT == 0 ? 16 : Math.min(250, now - sqPhaseT);
    sqPhase = (sqPhase + S.squadOrbitDir * S.squadOrbitSpeed * dtm / 1000) % 360;
  }
  sqPhaseT = now;
  // an enemy to attack: one you tapped, or the one closest to where you are shooting
  var tgt = null;
  if(sqAtk != null && now < sqAtkUntil && sqAtk.isValid()) tgt = sqAtk;
  else sqAtk = null;
  if(tgt == null && S.squadShoot && (pu.isShooting || Vars.player.shooting)){
    try{ tgt = Units.closestTarget(Vars.player.team(), pu.aimX, pu.aimY, 40, mkBoolf(e => true), mkBoolf(b => true)); }catch(err){}
  }
  for(var i = 0; i < n; i++){
    var c = sqCtl[sqOrder[i]], u = c.u;
    if(tgt != null){ sqCmdAttack(c, tgt); continue; }
    var hx, hy;
    if(S.squadMode == "hold"){
      if(!c.hold) c.hold = {x: u.x, y: u.y};
      hx = c.hold.x; hy = c.hold.y;
    }else if(S.squadMode == "orbit"){
      c.hold = null;
      var oa = sqPhase + i * 360 / n;
      hx = px + Mathf.cosDeg(oa) * S.squadOrbitR * 8;
      hy = py + Mathf.sinDeg(oa) * S.squadOrbitR * 8;
    }else{
      c.hold = null;
      var sl = sqSlot(i, n, rot);
      hx = cx + sl[0]; hy = cy + sl[1];
    }
    hx = Mathf.clamp(hx, 8, Vars.world.unitWidth() - 8);
    hy = Mathf.clamp(hy, 8, Vars.world.unitHeight() - 8);
    sqCmdPos(c, hx, hy);
  }
  sqFlush();
}

// a tap on the map while a squad tap mode is active
function sqTap(wx, wy){
  if(sqTapMode == "select"){
    var best = null, bd = 30;
    eachOf(Groups.unit, u => {
      if(!sqCanSelect(u)) return;
      var d = Mathf.dst(u.x, u.y, wx, wy);
      if(d < bd){ bd = d; best = u; }
    });
    if(best == null){ toast("No unit of yours there"); return; }
    sqToggle(best);
    toast("Selected " + sqOrder.length + " unit(s)");
  }else if(sqTapMode == "move"){
    sqMoveTarget = {x: wx, y: wy};
    S.squadMode = "move";
    sqTapMode = null;
    toast("Sending your units there");
  }else if(sqTapMode == "attack"){
    var t = null;
    try{ t = Units.closestTarget(Vars.player.team(), wx, wy, 30, mkBoolf(e => true), mkBoolf(b => true)); }catch(err){}
    if(t == null){ toast("Nothing to attack there"); return; }
    sqAtk = t; sqAtkUntil = Time.millis() + 10000;
    sqTapMode = null;
    toast("Attacking");
  }
}

// ---------- coordinates people say in chat ----------
// Reading coordinates by hand, character by character: the game's own regular-expression engine
// crashes on some patterns, so no regular expressions are used anywhere in this mod.
function sqNum(str, i){ // optional '-', then 1-4 digits -> [value, endIndex, digits] or null
  var j = i, neg = false;
  if(str.charAt(j) == "-"){ neg = true; j++; }
  var st = j;
  while(j < str.length && j - st < 5){
    var c = str.charCodeAt(j);
    if(c < 48 || c > 57) break;
    j++;
  }
  var n = j - st;
  if(n < 1 || n > 4) return null;
  var v = parseInt(str.substring(st, j), 10);
  return [neg ? -v : v, j, str.substring(st, j)];
}
function skipSp(str, i){ while(i < str.length && str.charAt(i) == " ") i++; return i; }
function isDig(c){ return c >= 48 && c <= 57; }

// the sender from a chat line like "[name]: message" or "<T> name: message"
// no regular expressions here: Rhino's regex engine crashes on some Android devices
function spotWho(text){
  var i = text.indexOf(": ");
  if(i < 1) return "";
  var who = text.substring(0, i).trim();
  if(who.charAt(0) == "<"){
    var end = who.indexOf(">");
    if(end > 0 && end <= 4) who = who.substring(end + 1).trim();
  }
  while(who.length > 0 && "[< ".indexOf(who.charAt(0)) >= 0) who = who.substring(1);
  while(who.length > 0 && "]> ".indexOf(who.charAt(who.length - 1)) >= 0) who = who.substring(0, who.length - 1);
  return who.length <= 40 ? who : "";
}

// drops hidden name tags and other characters that draw as blank gaps
function stripHidden(str){
  var out = "";
  for(var i = 0; i < str.length; i++){
    var c = str.charCodeAt(i);
    if(c == 0xad || c == 0xfeff || (c >= 0x200b && c <= 0x200f) || (c >= 0x2028 && c <= 0x202e) || (c >= 0x2060 && c <= 0x2064)) continue;
    out += str.charAt(i);
  }
  return out;
}

function addSpots(line){
  var raw = stripHidden(String(Strings.stripColors(line)));
  var plain = "", prevSp = false;
  for(var q = 0; q < raw.length; q++){
    var ch = raw.charAt(q);
    if(ch == " " || ch == "\t" || ch == "\n" || ch == "\r"){ if(!prevSp) plain += " "; prevSp = true; }
    else{ plain += ch; prevSp = false; }
  }
  var W = Vars.world.width(), H = Vars.world.height();
  var found = [];

  // "100,169", "100, 169", "(100, 169)", "@100,169"
  for(var i = 0; i < plain.length; i++){
    var c0 = plain.charCodeAt(i);
    var start = isDig(c0) || (plain.charAt(i) == "-" && i + 1 < plain.length && isDig(plain.charCodeAt(i + 1)));
    if(!start) continue;
    if(i > 0 && isDig(plain.charCodeAt(i - 1))) continue; // middle of a longer number
    var a = sqNum(plain, i);
    if(a == null) continue;
    var j = skipSp(plain, a[1]);
    if(plain.charAt(j) != ","){ i = a[1] - 1; continue; }
    j = skipSp(plain, j + 1);
    var b = sqNum(plain, j);
    if(b == null) continue;
    if(b[1] < plain.length && isDig(plain.charCodeAt(b[1]))) continue;
    i = b[1] - 1;
    if(b[2] == "000") continue; // "1,000 copper" is not a spot
    if(a[0] >= 0 && b[0] >= 0 && a[0] < W && b[0] < H) found.push([a[0], b[0]]);
  }

  // "x 100 y 169", "x:100, y=169"
  for(var k = 0; k < plain.length; k++){
    var xc = plain.charAt(k);
    if(xc != "x" && xc != "X") continue;
    if(k > 0){ // the x must stand alone, not sit inside a word like "max"
      var pcx = plain.charAt(k - 1);
      if((pcx >= "a" && pcx <= "z") || (pcx >= "A" && pcx <= "Z") || isDig(plain.charCodeAt(k - 1))) continue;
    }
    var j2 = skipSp(plain, k + 1);
    var sep = plain.charAt(j2);
    if(sep == ":" || sep == "=") j2 = skipSp(plain, j2 + 1);
    var a2 = sqNum(plain, j2);
    if(a2 == null) continue;
    var yAt = -1;
    for(var r = a2[1]; r < Math.min(plain.length, a2[1] + 7); r++){
      if(isDig(plain.charCodeAt(r))) break;
      var yc = plain.charAt(r);
      if(yc == " " || yc == "," || yc == ";") continue; // only separators may sit between x and y
      if(yc == "y" || yc == "Y") yAt = r;
      break;
    }
    if(yAt < 0) continue;
    var j3 = skipSp(plain, yAt + 1);
    var sep2 = plain.charAt(j3);
    if(sep2 == ":" || sep2 == "=") j3 = skipSp(plain, j3 + 1);
    var b2 = sqNum(plain, j3);
    if(b2 == null) continue;
    if(a2[0] >= 0 && b2[0] >= 0 && a2[0] < W && b2[0] < H) found.push([a2[0], b2[0]]);
  }

  var now = Time.millis();
  for(var n = 0; n < found.length; n++){
    var f = found[n];
    if(chatSpots.length > 0 && chatSpots[0].x == f[0] && chatSpots[0].y == f[1] && now - chatSpots[0].t < 10000) continue;
    chatSpots.unshift({x: f[0], y: f[1], text: plain.substring(0, 60), who: spotWho(plain), t: now});
    if(chatSpots.length > 8) chatSpots.pop();
  }
}
function chatScan(msgs){
  if(!S.chatSpots || msgs.size == 0) return;
  // newest message is first in the list; skip our own invisible pings
  var t0 = 0;
  while(t0 < msgs.size && String(msgs.get(t0)).indexOf(PING) >= 0) t0++;
  if(t0 >= msgs.size) return;
  var top = String(msgs.get(t0));
  if(lastTopLine == ""){ lastTopLine = top; return; } // don't read old chat on the first look
  if(top == lastTopLine) return;
  var fresh = [];
  for(var i = t0; i < Math.min(t0 + 10, msgs.size); i++){
    var line = String(msgs.get(i));
    if(line == lastTopLine) break;
    if(line.indexOf(PING) < 0) fresh.push(line);
  }
  lastTopLine = top;
  for(var j = fresh.length - 1; j >= 0; j--) addSpots(fresh[j]); // oldest first, so the newest ends up on top
}
function goToSpot(sp){
  if(S.spotFly){
    if(!alive()){ toast("You need a unit to go there"); return; }
    gotoPos = {x: sp.x * 8, y: sp.y * 8};
    toast("Flying to " + sp.x + "," + sp.y + " (tap Stop to cancel)");
    return;
  }
  // default: look at the spot with the camera, the unit stays where it is
  camId = -1;
  viewPos = {x: sp.x * 8, y: sp.y * 8};
  viewCX = Core.camera.position.x; viewCY = Core.camera.position.y;
  viewTouch = false;
  coordMark = {x: viewPos.x, y: viewPos.y, until: Time.millis() + 45000};
  toast("Looking at " + sp.x + "," + sp.y + " (drag the map or tap the button to go back)");
}
var camId = -1; // player the camera is following
function watchPlayer(p){
  gotoPos = null; coordMark = null; viewTouch = false;
  camId = p.id;
  viewPos = {x: p.unit().x, y: p.unit().y};
  viewCX = Core.camera.position.x; viewCY = Core.camera.position.y;
  toast("Camera following " + dname(p) + " (drag the map to stop)");
}
function viewBack(){
  camId = -1; viewPos = null; coordMark = null; viewTouch = false;
  try{ Vars.control.input.panning = false; }catch(err){} // desktop: let the camera follow the unit again
}
// glide the camera to the spot; dragging the map hands the camera back
function viewTick(){
  if(viewPos == null) return;
  if(camId != -1){
    var cp = Groups.player.getByID(camId);
    if(cp == null){ viewBack(); return; }
    // while they are dead the camera waits where they were
    if(!cp.dead()){ viewPos.x = cp.unit().x; viewPos.y = cp.unit().y; }
  }
  if(Core.input.isTouched()){
    var onUi = false;
    try{ onUi = Core.scene.hasMouse(); }catch(err){}
    if(!onUi){
      if(!viewTouch){ viewTouch = true; viewTX = Core.input.mouseX(); viewTY = Core.input.mouseY(); }
      else if(Math.abs(Core.input.mouseX() - viewTX) + Math.abs(Core.input.mouseY() - viewTY) > 25){ viewBack(); return; }
    }
  }else viewTouch = false;
  var glide = camId != -1 ? 1 : 0.3;
  viewCX += (viewPos.x - viewCX) * glide;
  viewCY += (viewPos.y - viewCY) * glide;
  viewVec.set(viewCX, viewCY);
  // the game's own function: moves the camera and stops it snapping back to the unit
  try{ Vars.control.input.panCamera(viewVec); }catch(err){ Core.camera.position.set(viewCX, viewCY); }
}

// ---------- performance: switch the extras off while the FPS is low ----------
function perfTick(){
  var now = Time.millis();
  if(now - perfAt < 1000) return;
  perfAt = now;
  if(S.perfMode == "lite"){ lite = true; return; }
  if(S.perfMode == "full"){ lite = false; return; }
  var fps = Core.graphics.getFramesPerSecond();
  if(!lite){
    if(fps > 0 && fps < 24){
      if(liteSince == 0) liteSince = now;
      if(now - liteSince > 3000){ lite = true; liteSince = 0; fpsOkSince = 0; }
    }else liteSince = 0;
  }else{
    if(fps >= 40){
      if(fpsOkSince == 0) fpsOkSince = now;
      if(now - fpsOkSince > 8000){ lite = false; fpsOkSince = 0; }
    }else fpsOkSince = 0;
  }
}

// ---------- brain ----------
function runBrain(u, core){
  if(!S.assist && assistCopied) dropCopied(u);
  if(gotoPos != null){
    u.mineTile = null; mineInfo = "";
    if(moveToward(u, gotoPos.x, gotoPos.y, 24)){ gotoPos = null; toast("Arrived"); }
    return true;
  }
  if(S.goCore){
    if(core == null){ S.goCore = false; return false; }
    if(moveToward(u, core.x, core.y, 40)) S.goCore = false;
    return true;
  }
  if(S.heal && healTick(u, core)){ u.mineTile = null; mineInfo = ""; return true; }
  if(S.assist && griefPlanned == 0 && delJobs.length == 0 && assistTick(u, core)){ u.mineTile = null; mineInfo = ""; return true; }
  if(S.rebuild && rebuildTick(u)){ u.mineTile = null; mineInfo = ""; return true; }
  if((S.buildNav || griefPlanned > 0 || delJobs.length > 0) && plannerTick(u)){ u.mineTile = null; mineInfo = ""; return true; }
  if(S.mine) return mineTick(u, core);
  return false;
}

function modUpdate(){
  fr++;
  holdOn = false;
  holdMineOn = false;
  if(Vars.state.isGame()){
    try{ detectTick(); }catch(err){}
    try{ saveTick(); }catch(err){}
    try{ dangerTick(); }catch(err){}
    try{ delTick(); }catch(err){ Log.err(err); delJobs = []; }
    try{ ohnoTick(); }catch(err){ Log.err(err); S.ohno = false; }
    try{ cfgTick(); }catch(err){ Log.err(err); cfgFix = []; }
    try{ cutTick(); }catch(err){ Log.err(err); relink = []; }
    if(Time.millis() - griefCheckAt > 500){ griefCheckAt = Time.millis(); try{ checkRemoved(); }catch(err){ Log.err(err); } }
    try{ coordTick(); }catch(err){}
    try{ viewTick(); }catch(err){ viewBack(); }
    try{ scanTick(); }catch(err){ wallJob = null; }
    try{ perfTick(); }catch(err){}
    ensureBar();
    if((fr & (lite ? 7 : 3)) == 0){
      try{ squadTick(); }catch(err){ Log.err(err); sqClear(); toast("[scarlet]Squad error, selection cleared"); }
    }
    if(respawnPos != null){
      if(Time.millis() > respawnPos.until) respawnPos = null;
      else if(Vars.player.dead()) Vars.player.set(respawnPos.x, respawnPos.y);
    }
  }
  if(!alive()) return;
  try{
    var now = Time.millis();
    if(now - speedAt > 500){ speedAt = now; applySpeed(); }
    if(S.camFollow && viewPos == null){ var cu = me(); Core.camera.position.set(cu.x, cu.y); }
    unitSwitchTick();
    if(S.manualOverride && manualInput()) lastManual = now;
    if(overridden()) return;
    var u = me();
    if(runBrain(u, u.closestCore())){
      holdV.set(u.vel); holdOn = true; holdUnit = u;
      holdMine = u.mineTile; holdMineOn = S.mine;
    }
  }catch(err){
    Log.err(err);
    holdOn = false;
    S.assist = false; S.mine = false; S.rebuild = false; S.heal = false; S.goCore = false; S.buildNav = false;
    toast("[scarlet]Mobile Tools error, automation turned off");
  }
}
Events.run(EventType.Trigger.update, () => {
  var t0 = Time.nanos();
  modUpdate();
  var dt = Time.nanos() - t0;
  profNs += dt;
  if(dt > profWorst) profWorst = dt;
  profFrames++;
  if(profFrames >= 120){ profMs = profNs / profFrames / 1e6; profMax = profWorst / 1e6; profNs = 0; profWorst = 0; profFrames = 0; }
});

// ---------- draw hook: runs after the game's own input each frame ----------
function rangeStep(mine){
  var now = Time.millis();
  if(rangeJob == null){
    if(now - rangeAt < 250) return;
    rangeAt = now;
    Core.camera.bounds(Tmp.r1);
    Tmp.r1.grow(320);
    var srcs = [];
    if(S.turretRanges) srcs.push({seq: Vars.indexer.getFlagged(mine, BlockFlag.turret), grp: false});
    if(S.enemyRanges) srcs.push({seq: Vars.indexer.getEnemy(mine, BlockFlag.turret), grp: false});
    if(S.unitRanges) srcs.push({seq: Groups.unit, grp: true});
    rangeJob = {srcs: srcs, si: 0, i: 0, list: [], x0: Tmp.r1.x, y0: Tmp.r1.y, x1: Tmp.r1.x + Tmp.r1.width, y1: Tmp.r1.y + Tmp.r1.height, team: mine};
  }
  var j = rangeJob, budget = 150;
  while(budget > 0 && j.si < j.srcs.length){
    var src = j.srcs[j.si];
    var n = src.grp ? src.seq.size() : src.seq.size;
    if(j.i >= n){ j.si++; j.i = 0; continue; }
    var b = src.grp ? src.seq.index(j.i) : src.seq.get(j.i);
    j.i++; budget--;
    if(b == null) continue;
    var bx = b.x, by = b.y;
    if(bx < j.x0 || bx > j.x1 || by < j.y0 || by > j.y1) continue;
    if(src.grp){
      if(b.team == j.team) continue;
      j.list.push({x: 0, y: 0, r: b.range(), c: b.team.color, a: 0.5, u: b});
    }else{
      j.list.push({x: bx, y: by, r: b.block.range, c: b.team.color, a: 0.6, u: null});
    }
  }
  if(j.si >= j.srcs.length){ rangeList = j.list; rangeJob = null; }
}

function modDraw(){
  if(!holdOn && !holdMineOn && shootSrc == null && coordMark == null && gotoPos == null && viewPos == null && !(S.squadMode == "orbit" && sqOrder.length > 0) && !(S.turretRanges || S.enemyRanges || S.unitRanges || S.power)) return;
  try{
    // while automation is in charge, undo movement/mining resets the normal controls added
    if(holdOn && alive() && me() == holdUnit) holdUnit.vel.set(holdV);
    if(holdMineOn && alive() && me() == holdUnit){
      var hm = holdMine;
      if(hm != null && !holdUnit.within(hm.worldx(), hm.worldy(), holdUnit.type.mineRange + 8)) hm = null;
      holdUnit.mineTile = hm;
    }
    // on the phone controls the unit chases the camera: while looking at a spot, keep it where it is
    if(viewPos != null && alive()) me().vel.setZero();
    // copy the helped player's shooting and aim
    if(S.copyShoot && shootSrc != null && alive() && shootSrc.isShooting){
      var mu = me();
      try{ mu.aim(shootSrc.aimX, shootSrc.aimY); }catch(err2){ mu.aimX = shootSrc.aimX; mu.aimY = shootSrc.aimY; }
      mu.isShooting = true;
      Vars.player.shooting = true;
      Vars.player.mouseX = shootSrc.aimX;
      Vars.player.mouseY = shootSrc.aimY;
    }
  }catch(err){}
  holdOn = false; holdMineOn = false; shootSrc = null;

  try{
    if(coordMark != null){
      if(Time.millis() > coordMark.until) coordMark = null;
      else{
        Draw.z(Layer.overlayUI);
        Lines.stroke(1.5);
        Draw.color(Color.white, 0.9);
        Lines.circle(coordMark.x, coordMark.y, 6);
        Draw.reset();
      }
    }
  }catch(err){ coordMark = null; }

  try{
    if(S.squadMode == "orbit" && sqOrder.length > 0 && alive()){
      var opu = me();
      Draw.z(Layer.overlayUI);
      Draw.color(Color.white, 0.25);
      Lines.stroke(1);
      Lines.circle(opu.x, opu.y, S.squadOrbitR * 8);
      Draw.reset();
    }
  }catch(err){}

  try{
    if(gotoPos != null){
      Draw.z(Layer.overlayUI);
      Lines.stroke(2);
      Draw.color(Color.white, 0.9);
      Lines.circle(gotoPos.x, gotoPos.y, 10);
      Draw.reset();
    }
  }catch(err){}

  if(!Vars.state.isGame()) return;
  if(!(S.turretRanges || S.enemyRanges || S.unitRanges || S.power)) return;
  try{
    var mine = Vars.player.team();
    var nowD = Time.millis();
    if(!(S.turretRanges || S.enemyRanges || S.unitRanges)){ rangeList = []; rangeJob = null; }
    else if(lite){ rangeList = []; rangeJob = null; }
    else rangeStep(mine);
    Draw.z(Layer.overlayUI);
    Lines.stroke(1.2);
    for(var ri = 0; ri < rangeList.length; ri++){
      var re = rangeList[ri];
      Draw.color(re.c, re.a);
      if(re.u != null){
        if(!re.u.isValid()) continue;
        Lines.circle(re.u.x, re.u.y, re.r);
      }else Lines.circle(re.x, re.y, re.r);
    }
    if(S.power){
      var now = Time.millis();
      if(lite) powerBad = [];
      else if(now - powerAt > 1000){
        powerAt = now;
        var found = [];
        var rad = Math.max(Core.camera.width, Core.camera.height) * 0.7;
        Vars.indexer.allBuildings(Core.camera.position.x, Core.camera.position.y, rad, mkCons(b => {
          if(b.team == mine && b.power != null && b.block.consumesPower && b.shouldConsume() && b.power.status < 0.5) found.push({x: b.x, y: b.y, r: b.block.size * 4 + 3});
        }));
        powerBad = found;
      }
      Draw.color(Color.scarlet, 0.9);
      for(var i = 0; i < powerBad.length; i++) Lines.circle(powerBad[i].x, powerBad[i].y, powerBad[i].r);
    }
    Draw.reset();
  }catch(err){
    Log.err(err);
    S.turretRanges = false; S.enemyRanges = false; S.unitRanges = false; S.power = false;
    Draw.reset();
  }
}
Events.run(EventType.Trigger.draw, () => {
  var t0 = Time.nanos();
  modDraw();
  try{ drawGrief(); }catch(err){ Draw.reset(); }
  var dt = Time.nanos() - t0;
  profNs += dt;
  if(dt > profWorst) profWorst = dt;
});

try{
  Events.run(EventType.Trigger.preDraw, () => {
    if(viewPos != null) Core.camera.position.set(viewCX, viewCY);
  });
}catch(err){ Log.err(err); }

// ---------- anti grief ----------
Events.on(EventType.BlockBuildBeginEvent, e => {
  try{
    if(!e.breaking || e.unit == null || !e.unit.isPlayer() || e.team != Vars.player.team()) return;
    var pl = e.unit.getPlayer();
    if(pl == null || pl == Vars.player || isTrusted(pl)) return;
    var cb = e.tile.build;
    if(cb == null) return;
    var blk = (cb.current != null && cb.current != Blocks.air) ? cb.current : cb.previous;
    if(blk == null || blk == Blocks.air) return;
    var cfg = null;
    try{ if(cb.prevBuild != null && cb.prevBuild.size > 0) cfg = cb.prevBuild.first().config(); }catch(err2){}
    for(var i = removed.length - 1; i >= 0; i--){
      var o = removed[i];
      if(o.x != e.tile.x || o.y != e.tile.y) continue;
      if(!o.done && o.block != blk) return;
      removed.splice(i, 1);
    }
    removed.push({x: e.tile.x, y: e.tile.y, rot: cb.rotation, block: blk, cfg: cfg, pid: pl.id, name: dname(pl), t: Time.millis()});
    if(removed.length > 500) removed.shift();
  }catch(err){ Log.err(err); }
});

Events.on(EventType.BlockBuildEndEvent, e => {
  try{
    if(e.unit == null) return;
    if(!e.breaking && e.unit == Vars.player.unit() && e.tile.build != null){
      undoStack.push({x: e.tile.x, y: e.tile.y});
      if(undoStack.length > 60) undoStack.shift();
    }
    if(!e.breaking || !e.unit.isPlayer() || e.team != Vars.player.team()) return;
    var p = e.unit.getPlayer();
    if(p == null || p == Vars.player || isTrusted(p)) return;
    var now = Time.millis();
    if(S.grief){
      var rec = tally[p.id];
      var gl = GRIEF_LEVELS[S.griefLevel];
      if(rec == null || now - rec.t0 > gl[1]){ rec = {t0: now, n: 0}; tally[p.id] = rec; }
      rec.n++;
      if(rec.n >= gl[0] && !flagged[p.id]){
        flagged[p.id] = dname(p); // stays watched for the rest of the session
        var msg = dname(p) + ": " + rec.n + " blocks removed @" + e.tile.x + "," + e.tile.y;
        griefLog.unshift(msg);
        if(griefLog.length > 12) griefLog.pop();
        chatAlert(msg);
        addSpots(msg);
      }
    }
    if(S.griefRebuild && (S.griefAll || flagged[p.id]) && alive()){
      var theirs = removed.filter(r => r.pid == p.id);
      if(theirs.length > 0){
        var n = queueRebuild(theirs, true);
        if(n > 0 && now - lastRebuildToast > 3000){
          lastRebuildToast = now;
          toast("Added " + n + " blocks removed by " + dname(p) + " to build planner");
        }
      }
    }
  }catch(err){ Log.err(err); }
});

Events.on(EventType.PlayerJoin, e => {
  toast(dname(e.player) + " joined");
  var now = Time.millis();
  if(S.announce && now - lastPing > 20000) pingDue = now + 2500;
});
Events.on(EventType.PlayerLeave, e => { toast(dname(e.player) + " left"); });
Events.on(EventType.WorldLoadEvent, e => {
  healing = false; assistCopied = false; oreTile = null; matchTile = null; autoItem = null; curItemAt = 0; oreCache = {}; nearCache = {}; ourPlan = null;
  undoStack = []; tally = {}; removed = []; flagged = {}; modSeen = {}; ownerSeen = {}; ignoreUntil = {};
  worldStart = Time.millis();
  if(S.announce) pingDue = Time.millis() + 6000;
  sqClear(); sqTapMode = null;
  chatSpots = []; lastTopLine = ""; gotoPos = null; lastTexts = {}; viewBack(); griefPlanned = 0; dangers = []; dangerSeen = {}; cuts = []; cutNews = {}; relink = [];
  vkDone = {}; delFrom = {}; delJobs = []; S.ohno = false; cfgKnown = {}; cfgChanges = {}; cfgNews = {}; cfgFix = []; cfgScan = 0;
  S.goCore = false;
});

// ---------- power node disconnects ----------
function isNode(b){ return b != null && b.block instanceof Packages.mindustry.world.blocks.power.PowerNode; }
function stillCut(c){
  var b = Vars.world.build(c.x, c.y);
  return isNode(b) && Vars.world.build(c.pos) != null && !b.power.links.contains(c.pos);
}

Events.on(EventType.ConfigEvent, e => {
  try{
    var pl = e.player, b = e.tile;
    if(pl == null || pl == Vars.player || pl.team() != Vars.player.team() || isTrusted(pl) || !isNode(b)) return;
    var pos = Number(e.value);
    if(isNaN(pos) || b.power.links.contains(pos)) return; // a new link, not a disconnect
    var x = b.tileX(), y = b.tileY();
    cuts = cuts.filter(c => !(c.x == x && c.y == y && c.pos == pos));
    cuts.push({x: x, y: y, pos: pos, name: dname(pl)});
    if(cuts.length > 200) cuts.shift();
    if(S.griefLinks){
      var n = cutNews[pl.id];
      if(n == null) n = cutNews[pl.id] = {count: 0, name: dname(pl)};
      n.count++; n.x = x; n.y = y; n.at = Time.millis();
    }
  }catch(err){ Log.err(err); }
});

// one warning per burst, and reconnecting one link at a time so the server doesn't rate limit us
function cutTick(){
  var now = Time.millis();
  for(var id in cutNews){
    var n = cutNews[id];
    if(now - n.at < 1500) continue;
    var msg = n.name + ": disconnected " + n.count + " power link(s) @" + n.x + "," + n.y;
    delete cutNews[id];
    griefLog.unshift(msg);
    if(griefLog.length > 12) griefLog.pop();
    chatAlert(msg);
    addSpots(msg);
  }
  if(relink.length > 0 && now - relinkAt > 250){
    relinkAt = now;
    var c = relink.shift();
    if(stillCut(c)) Vars.world.build(c.x, c.y).configure(new java.lang.Integer(c.pos));
  }
}

// ---------- remember settings between restarts ----------
// automation that moves your unit is left out on purpose, so nothing starts by itself
var NOSAVE = {ohno: 1, assist: 1, mine: 1, goCore: 1, targetId: 1, tab: 1, wantUnit: 1, squadMode: 1, owner: 1};
var lastSaved = "", saveAt = 0;
function settingsText(){
  var o = {};
  for(var k in S){
    var t = typeof S[k];
    if(!NOSAVE[k] && k.indexOf("squad") != 0 && (t == "boolean" || t == "number" || t == "string")) o[k] = S[k];
  }
  return JSON.stringify(o);
}
function loadSettings(){
  try{
    var o = JSON.parse(String(Core.settings.getString("mt-all", "{}")));
    for(var k in o) if(!NOSAVE[k] && typeof o[k] == typeof S[k]) S[k] = o[k];
  }catch(err){ Log.err(err); }
  lastSaved = settingsText();
}
function saveTick(){
  if(Time.millis() - saveAt < 1000) return;
  saveAt = Time.millis();
  var now = settingsText();
  if(now != lastSaved){ lastSaved = now; Core.settings.put("mt-all", now); }
}

// ---------- danger warnings ----------
var dangers = [], dangerSeen = {}, dangerAt = 0;
function dangerWarn(key, msg, x, y){
  var now = Time.millis();
  if(dangerSeen[key] > now) return;
  dangerSeen[key] = now + 60000;
  dangers.unshift({msg: msg, x: x, y: y});
  if(dangers.length > 8) dangers.pop();
  chatAlert(msg);
  addSpots(msg);
}

Events.on(EventType.BlockBuildBeginEvent, e => {
  try{
    if(!S.danger || e.breaking || e.unit == null || !e.unit.isPlayer() || e.team != Vars.player.team()) return;
    var pl = e.unit.getPlayer(), cb = e.tile.build;
    if(pl == null || pl == Vars.player || isTrusted(pl) || cb == null || cb.current != Blocks.thoriumReactor) return;
    var x = e.tile.x, y = e.tile.y, core = coreNear(x * 8, y * 8);
    if(core != null && Mathf.dst(core.x, core.y, x * 8, y * 8) <= 30 * 8)
      dangerWarn("near" + x + "," + y, dname(pl) + ": thorium reactor near core @" + x + "," + y, x, y);
  }catch(err){ Log.err(err); }
});

// a heating reactor has lost its coolant (none, or the wrong liquid feeding it)
function dangerTick(){
  if(!S.danger || Time.millis() - dangerAt < 1000) return;
  dangerAt = Time.millis();
  var list = Vars.player.team().data().getBuildings(Blocks.thoriumReactor);
  for(var i = 0; i < list.size; i++){
    var b = list.get(i);
    if(b.heat > 0.2) dangerWarn("hot" + b.tileX() + "," + b.tileY(), "Reactor overheating @" + b.tileX() + "," + b.tileY(), b.tileX(), b.tileY());
  }
}

// ---------- changed block settings ----------
// the game only reports a setting after it changed, so remember what each one was beforehand
var cfgKnown = {}, cfgChanges = {}, cfgNews = {}, cfgFix = [], cfgFixAt = 0, cfgScan = 0;
// work out each block type once; asking Java about every building every frame is slow
var cfgKind = {}; // block id: 0 no setting, 1 setting, 2 link
function kindOf(k){
  var id = k.id, t = cfgKind[id];
  if(t === undefined){
    var w = Packages.mindustry.world.blocks;
    t = (k instanceof w.distribution.ItemBridge || k instanceof w.distribution.MassDriver) ? 2 :
      (k instanceof w.distribution.Sorter || k instanceof w.distribution.DirectionalUnloader ||
       k instanceof w.distribution.DuctRouter || k instanceof w.storage.Unloader) ? 1 : 0;
    cfgKind[id] = t;
  }
  return t;
}
function usesLink(b){ return kindOf(b.block) == 2; }
function hasSetting(b){ return kindOf(b.block) != 0; }
function settingOf(b){ return usesLink(b) ? Number(b.link) : b.config(); }
function sameSetting(a, b){ return String(a) == String(b); }

function cfgStill(c){
  var b = Vars.world.build(c.x, c.y);
  return b != null && b.block == c.block && !sameSetting(settingOf(b), c.old);
}

Events.on(EventType.ConfigEvent, e => {
  try{
    var b = e.tile;
    if(b == null || b.team != Vars.player.team() || !hasSetting(b)) return;
    var pos = b.pos(), known = cfgKnown[pos], val = settingOf(b);
    cfgKnown[pos] = {block: b.block, val: val};
    var pl = e.player;
    if(pl == null || pl == Vars.player || isTrusted(pl)) return;
    var c = cfgChanges[pos];
    if(c != null && c.block == b.block){ if(sameSetting(val, c.old)) delete cfgChanges[pos]; else c.name = dname(pl); return; }
    // setting something that was empty is normal building, not a change
    if(known == null || known.block != b.block || sameSetting(known.val, val) || known.val == null || known.val === -1) return;
    cfgChanges[pos] = {x: b.tileX(), y: b.tileY(), block: b.block, old: known.val, name: dname(pl)};
    if(S.griefConfig){
      var n = cfgNews[pl.id];
      if(n == null) n = cfgNews[pl.id] = {count: 0, name: dname(pl)};
      n.count++; n.x = b.tileX(); n.y = b.tileY(); n.at = Time.millis();
    }
  }catch(err){ Log.err(err); }
});

function cfgTick(){
  var now = Time.millis();
  // a few hundred buildings per frame so big bases don't lag
  var all = Vars.player.team().data().buildings;
  var steps = S.griefConfig ? Math.min(40, all.size) : 0;
  for(var i = 0; i < steps; i++){
    if(cfgScan >= all.size) cfgScan = 0;
    var b = all.get(cfgScan++);
    if(!hasSetting(b)) continue;
    var pos = b.pos(), k = cfgKnown[pos];
    if(k == null || k.block != b.block) cfgKnown[pos] = {block: b.block, val: settingOf(b)};
  }
  for(var id in cfgNews){
    var n = cfgNews[id];
    if(now - n.at < 1500) continue;
    delete cfgNews[id];
    var msg = n.name + ": changed " + n.count + " block setting(s) @" + n.x + "," + n.y;
    griefLog.unshift(msg);
    if(griefLog.length > 12) griefLog.pop();
    chatAlert(msg);
    addSpots(msg);
  }
  if(cfgFix.length > 0 && now - cfgFixAt > 250){
    cfgFixAt = now;
    var c = cfgFix.shift();
    if(cfgStill(c)) Vars.world.build(c.x, c.y).configure(typeof c.old == "number" ? new java.lang.Integer(c.old) : c.old);
  }
}

// ---------- what the missing blocks cost ----------
function rebuildCost(){
  checkRemoved();
  var need = {}, list = [];
  for(var i = 0; i < removed.length; i++){
    if(removed[i].done) continue;
    var req = removed[i].block.requirements;
    for(var k = 0; k < req.length; k++){
      var id = req[k].item.id;
      if(need[id] == null){ need[id] = {item: req[k].item, amount: 0}; list.push(need[id]); }
      need[id].amount += req[k].amount * Vars.state.rules.buildCostMultiplier;
    }
  }
  var core = Vars.player.team().core();
  for(var j = 0; j < list.length; j++){
    list[j].amount = Math.ceil(list[j].amount);
    list[j].have = core == null ? 0 : core.items.get(list[j].item);
  }
  return list;
}

// ---------- auto ohno ----------
var ohnoAt = 0;
function ohnoTick(){
  if(!S.ohno || !Vars.net.active() || Time.millis() - ohnoAt < S.ohnoGap * 1000) return;
  ohnoAt = Time.millis();
  Call.sendChatMessage(S.ohnoCmd);
}

// ---------- auto votekick after repairing someone's damage ----------
var vkDone = {}, vkAt = 0;
function vkCheck(){
  if(!S.vkAuto || !Vars.net.active() || Time.millis() - vkAt < 60000) return;
  var count = {};
  for(var i = 0; i < removed.length; i++) if(removed[i].sent) count[removed[i].pid] = (count[removed[i].pid] || 0) + 1;
  for(var id in count){
    if(vkDone[id] || count[id] < S.vkMin) continue;
    var p = Groups.player.getByID(Number(id));
    if(p == null || p == Vars.player || p.admin || isTrusted(p)) continue;
    vkDone[id] = true; vkAt = Time.millis();
    Call.sendChatMessage("/votekick #" + p.id + " griefing: removed " + count[id] + " blocks");
    toast("Started a votekick on " + dname(p));
    return;
  }
}

// ---------- delete what a picked player builds ----------
var delFrom = {}, delJobs = [], delAt = 0;
function blockAt(b){ return b.block instanceof Packages.mindustry.world.blocks.ConstructBlock ? b.current : b.block; }

Events.on(EventType.BlockBuildBeginEvent, e => {
  try{
    if(e.breaking || e.unit == null || !e.unit.isPlayer() || e.team != Vars.player.team()) return;
    var pl = e.unit.getPlayer(), cb = e.tile.build;
    if(pl == null || pl == Vars.player || !delFrom[pl.id] || pl.admin || isTrusted(pl) || cb == null) return;
    delJobs = delJobs.filter(j => !(j.x == e.tile.x && j.y == e.tile.y));
    delJobs.push({x: e.tile.x, y: e.tile.y, block: blockAt(cb)});
    delAt = 0;
  }catch(err){ Log.err(err); }
});

// keeps a break plan in the planner until each of their blocks is gone
function delTick(){
  if(delJobs.length == 0 || !alive() || !me().canBuild() || Time.millis() - delAt < 500) return;
  delAt = Time.millis();
  var u = me(), planned = {}, added = false;
  for(var i = 0; i < u.plans.size; i++){
    var pl = u.plans.get(i);
    if(pl.breaking) planned[pl.x + "," + pl.y] = true;
  }
  delJobs = delJobs.filter(j => {
    var b = Vars.world.build(j.x, j.y);
    return b != null && b.team == Vars.player.team() && blockAt(b) == j.block;
  });
  for(var k = 0; k < delJobs.length; k++){
    var j = delJobs[k];
    if(planned[j.x + "," + j.y]) continue;
    if(!added){ dropCopied(u); added = true; }
    u.addBuild(new BuildPlan(j.x, j.y), false);
  }
  if(added){ u.updateBuilding = true; ourPlan = null; plannerSkipUntil = 0; }
}

function delStop(){
  if(alive()){
    var u = me();
    for(var i = u.plans.size - 1; i >= 0; i--){
      var pl = u.plans.get(i);
      for(var k = 0; k < delJobs.length; k++)
        if(pl.breaking && pl.x == delJobs[k].x && pl.y == delJobs[k].y){ u.plans.remove(pl, true); break; }
    }
  }
  delFrom = {}; delJobs = [];
}

// ---------- building helpers ----------
function undoLast(n){
  var u = me();
  var c = 0;
  while(c < n && undoStack.length > 0){
    var r = undoStack.pop();
    u.addBuild(new BuildPlan(r.x, r.y));
    c++;
  }
  toast("Queued " + c + " deconstructions");
}

function upgradeNearby(){
  var u = me();
  var map = replaceMap();
  var n = 0;
  Vars.indexer.allBuildings(u.x, u.y, Vars.buildingRange, mkCons(b => {
    if(b.team != u.team) return;
    for(var i = 0; i < map.length; i++){
      if(b.block == map[i][0] && Build.validPlace(map[i][1], u.team, b.tileX(), b.tileY(), b.rotation)){
        u.addBuild(new BuildPlan(b.tileX(), b.tileY(), b.rotation, map[i][1]));
        n++;
      }
    }
  }));
  toast("Queued " + n + " upgrades");
}

// ---------- status line (cached so it costs almost nothing) ----------
function statusText(){
  var now = Time.millis();
  if(now - statusAt < 300) return statusCache;
  statusAt = now;
  var s = [];
  if(overridden() && (S.assist || S.mine || S.rebuild || S.goCore || healing)) s.push("(paused)");
  if(S.goCore) s.push("to core");
  if(healing) s.push("healing:" + healInfo);
  if(S.assist){
    var p = S.targetId == -1 ? null : Groups.player.getByID(S.targetId);
    var hn = "";
    if(assistInfo == "helping" && lastTargetId != -1){ var hp = Groups.player.getByID(lastTargetId); if(hp != null) hn = " " + dname(hp); }
    s.push("help:" + (p == null ? "anyone" : dname(p) + (!sameTeam(p) ? " (other team, not helping)" : "")) + (assistInfo != "" ? " [" + assistInfo + (p == null ? hn : "") + "]" : ""));
  }
  if(griefPlanned > 0) s.push("restoring:" + griefPlanned);
  if(S.rebuild) s.push("rebuild" + (alive() ? "(" + me().team.data().plans.size + ")" : ""));
  if(S.wantUnit != "") s.push("unit:" + S.wantUnit);
  if(sqOrder.length > 0) s.push("squad:" + sqOrder.length + " " + S.squadMode + (S.squadShoot ? "+shoot" : ""));
  if(S.mine) s.push("mine:" + MINE_CHOICES[S.mineIdx] + (mineInfo != "" ? " [" + mineInfo + "]" : ""));
  statusCache = s.length ? "[accent]" + s.join(" ") : "";
  return statusCache;
}

function infoText(){
  var now = Time.millis();
  if(now - infoAt2 < 500) return infoCache;
  infoAt2 = now;
  var sec = Math.max(0, Math.floor((now - worldStart) / 1000));
  var mm = Math.floor(sec / 60), ss = sec % 60;
  infoCache = Core.graphics.getFramesPerSecond() + " fps   " + mm + ":" + (ss < 10 ? "0" : "") + ss + "   mod " + profMs.toFixed(2) + "ms (worst " + profMax.toFixed(1) + ")" + (lite ? "   [scarlet]lite[]" : "");
  return infoCache;
}

// ---------- UI ----------
Log.info("Mobile Tools: script loaded");
S.markName = Core.settings.getBool("mt-mark", true);
S.announce = Core.settings.getBool("mt-announce", false);
S.barMin = Core.settings.getBool("mt-min", false);
S.coords = Core.settings.getBool("mt-coords", true);
S.lifo = Core.settings.getBool("mt-lifo", false);
S.chatSpots = Core.settings.getBool("mt-spots", true);
S.owner = OWNER_BUILD && Core.settings.getBool("mt-owner", true);
S.spotFly = Core.settings.getBool("mt-spotfly", false);
S.helpTrusted = Core.settings.getBool("mt-helptrust", false);
S.perfMode = String(Core.settings.getString("mt-perf", "auto"));
try{
  var sqSaved = JSON.parse(String(Core.settings.getString("mt-squad", "{}")));
  for(var sqk in sqSaved) if(sqk.indexOf("squad") == 0 && sqk != "squadMode") S[sqk] = sqSaved[sqk];
}catch(err){}
S.monitor = Core.settings.getBool("mt-mon", false);
try{
  S.griefLevel = parseInt(String(Core.settings.getString("mt-gl", "1")));
  if(!(S.griefLevel >= 0 && S.griefLevel <= 2)) S.griefLevel = 1;
}catch(err){ S.griefLevel = 1; }
try{
  var mk = String(Core.settings.getString("mt-marked", "")).split("\n");
  for(var mi = 0; mi < mk.length; mi++) if(mk[mi].length > 0) ignored[mk[mi]] = true;
}catch(err){}
try{
  S.helpMove = parseInt(String(Core.settings.getString("mt-helpmove", "0")));
  if(!(S.helpMove >= 0 && S.helpMove < HELP_MOVES.length)) S.helpMove = 0;
}catch(err){ S.helpMove = 0; }
loadTrusted();
loadSettings();

Events.on(EventType.ClientLoadEvent, e => {
  try{
  applyNameMark();

  var menu = new BaseDialog("Mobile Tools");
  menu.addCloseButton();
  var picker = new BaseDialog("Who to help?");
  picker.addCloseButton();
  var unitPicker = new BaseDialog("Auto-switch to which unit?");
  unitPicker.addCloseButton();
  var rebuildPicker = new BaseDialog("Rebuild blocks removed by...");
  rebuildPicker.addCloseButton();
  var watchDlg = new BaseDialog("Follow a player");
  watchDlg.addCloseButton();
  function openWatch(){
    watchDlg.cont.clear();
    watchDlg.cont.pane(mkCons(p => {
      if(camId != -1) btn(p, "Stop following", () => { viewBack(); watchDlg.hide(); });
      var any = false;
      Groups.player.each(mkCons(o => {
        if(o == Vars.player) return;
        any = true;
        btn(p, (camId == o.id ? "[accent]> " : "") + dname(o) + (o.dead() ? " [lightgray](respawning)" : ""), () => {
          if(o.dead()){ toast(dname(o) + " has no unit yet"); return; }
          watchPlayer(o); watchDlg.hide();
        });
      }));
      if(!any) p.add("[lightgray]No other players here.").left().row();
    })).width(360).grow();
    watchDlg.show();
  }
  var spotsDlg = new BaseDialog("Cords In chat");
  spotsDlg.addCloseButton();

  var TOGST = null;
  try{ TOGST = Styles.togglet; }catch(err){}
  var barDrag = {moved: false}, monDrag = {moved: false};
  var holder = new Packages.arc.scene.ui.layout.Table();

  function section(p, name, note){
    p.add("[accent]" + name).left().padTop(12).row();
    if(note) p.add("[lightgray]" + note).left().wrap().growX().row();
  }
  function toggle(p, label, key){ p.check(label, S[key], mkBoolc(v => { S[key] = v; })).left().row(); }
  function btn(p, label, run){ p.button(label, mkRun(run)).growX().height(46).pad(2).row(); }
  var advOpen = {};
  // these options are always shown now
  function more(p, id, fill){ fill(); }
  function slide(p, label, key, min, max, step){
    var sl = new Packages.arc.scene.ui.Slider(min, max, step, false);
    var lab = new Packages.arc.scene.ui.Label("");
    function upd(){ lab.setText(label + ": [accent]" + (Math.round(S[key] * 100) / 100)); }
    function set(v, fromSlider){
      v = Mathf.clamp(Math.round(v / step) * step, min, max);
      S[key] = v;
      if(!fromSlider) sl.setValue(v);
      upd(); sqSave();
    }
    sl.setValue(S[key]);
    upd();
    sl.moved(mkFloatc(v => set(v, true)));
    p.add(lab).left().padTop(6).row();
    var row = new Packages.arc.scene.ui.layout.Table();
    row.button("-", mkRun(() => set(S[key] - step, false))).size(40);
    row.add(sl).growX().pad(4);
    row.button("+", mkRun(() => set(S[key] + step, false))).size(40);
    p.add(row).growX().padBottom(4).row();
  }

  var TOGI = null, CLEARI = null, BARBG = null;
  try{ TOGI = Styles.clearTogglei; }catch(err){}
  try{ CLEARI = Styles.cleari; }catch(err){}
  try{ BARBG = Styles.black6; }catch(err){}
  function ic(name){
    var names = (name instanceof Array) ? name : [name];
    for(var i = 0; i < names.length; i++){
      try{ var d = Icon[names[i]]; if(d != null) return d; }catch(err){}
    }
    return null;
  }

  // small icon toggle for the quick bar (falls back to a text button if the icon is missing)
  function barToggle(t, iconName, label, key){
    var run = mkRun(() => { if(!barDrag.moved) S[key] = !S[key]; });
    var d = ic(iconName);
    var c;
    if(d != null && TOGI != null){ c = t.button(d, TOGI, run); c.size(38, 38).pad(1); }
    else if(TOGST != null){ c = t.button(label, TOGST, run); c.size(58, 38).pad(1); try{ c.get().getLabel().setFontScale(0.7); }catch(err){} }
    else { c = t.button(label, run); c.size(58, 38).pad(1); }
    try{ var b = c.get(); b.update(mkRun(() => { if((fr % 6) == 0) b.setChecked(S[key]); })); }catch(err){}
    return c;
  }
  function barButton(t, iconName, label, fn){
    var run = mkRun(() => { if(!barDrag.moved) fn(); });
    var d = iconName == null ? null : ic(iconName);
    var c;
    if(d != null && CLEARI != null){ c = t.button(d, CLEARI, run); c.size(38, 38).pad(1); }
    else { c = t.button(label, run); c.size(iconName == null ? 38 : 58, 38).pad(1); }
    return c;
  }
  function smallLabel(c){ try{ c.get().setFontScale(0.8); }catch(err){} return c; }

  function buildBar(){
    holder.clear();
    monL = null; monR = null; monP = null; monAt = 0;
    spotBtn = null; lastSpotTxt = "";
    try{ if(BARBG != null) holder.background(BARBG); }catch(err){}
    if(S.barMin){
      barButton(holder, null, "MT", () => { S.barMin = false; Core.settings.put("mt-min", false); Core.app.post(mkRun(() => buildBar())); });
    }else{
      var icons = new Packages.arc.scene.ui.layout.Table();
      holder.add(icons).colspan(10).left();
      barButton(icons, "menu", "MT", () => { refresh(); menu.show(); });
      barToggle(icons, "players", "Help", "assist");
      barToggle(icons, "pick", "Mine", "mine");
      barToggle(icons, ["wrench", "hammer", "tools", "pencil"], "Plan", "buildNav");
      barToggle(icons, "refresh", "Rebuild", "rebuild");
      barToggle(icons, "add", "Heal", "heal");
      barToggle(icons, "eye", "Me", "camFollow");
      barButton(icons, "zoom", "Watch", openWatch);
      barToggle(icons, "noIcon", "Ohno", "ohno");
      barToggle(icons, "chartBar", "Stats", "monitor");
      barButton(icons, "cancel", "Stop", () => { S.assist = false; S.mine = false; S.rebuild = false; S.goCore = false; S.heal = false; S.ohno = false; gotoPos = null; viewBack(); cancelRebuild(); delStop(); });
      barButton(icons, null, "-", () => { S.barMin = true; Core.settings.put("mt-min", true); Core.app.post(mkRun(() => buildBar())); });
      holder.row();
      smallLabel(holder.label(mkProv(() => statusText())).colspan(10).left().width(340).wrap());
      holder.row();
      smallLabel(holder.label(mkProv(() => infoText())).colspan(10).left());
      if(S.monitor){
        holder.row();
        monL = holder.add("[lightgray]loading...").colspan(5).left().top().padTop(4).get();
        monR = holder.add("").colspan(5).left().top().padTop(4).get();
        holder.row();
        monP = holder.add("").colspan(10).left().padTop(4).get();
        try{ monL.setFontScale(0.8); monR.setFontScale(0.8); monP.setFontScale(0.8); }catch(err){}
      }
      holder.row();
      spotBtn = holder.button("[lightgray]Cords In chat", mkRun(() => { if(!barDrag.moved) spotClick(); })).colspan(10).left().height(30).get();
      try{ spotBtn.getLabel().setFontScale(0.7); }catch(err){}
    }
    holder.pack();
  }

  function makeDrag(tbl, key, defX, defY){
    var st = {dragging: false, moved: false};
    var offX = 0, offY = 0, downX = 0, downY = 0;
    var px = defX, py = defY;
    var saved = String(Core.settings.getString(key, ""));
    if(saved.indexOf(",") > 0){
      var parts = saved.split(",");
      px = parseFloat(parts[0]); py = parseFloat(parts[1]);
    }
    if(isNaN(px) || isNaN(py)){ px = defX; py = defY; }
    tbl.setPosition(px, py);
    st.tick = function(){
      var touched = Core.input.isTouched();
      if(!touched && !st.dragging){
        st.n = (st.n || 0) + 1;
        if(st.n % 30 != 0) return; // idle: only the on-screen check, twice a second
      }
      var mx = Core.input.mouseX(), my = Core.input.mouseY();
      if(touched){
        if(!st.dragging && Core.input.justTouched() && tbl.visible && mx >= tbl.x && mx <= tbl.x + tbl.getWidth() && my >= tbl.y && my <= tbl.y + tbl.getHeight()){
          st.dragging = true; st.moved = false; offX = mx - tbl.x; offY = my - tbl.y; downX = mx; downY = my;
        }
        if(st.dragging){
          if(Math.abs(mx - downX) + Math.abs(my - downY) > 20) st.moved = true;
          if(st.moved) tbl.setPosition(mx - offX, my - offY);
        }
      }else if(st.dragging){
        st.dragging = false;
        Core.settings.put(key, tbl.x + "," + tbl.y);
      }
      // keep it on screen, even after a rotation or resize
      var W = Core.graphics.getWidth(), H = Core.graphics.getHeight();
      var cx = Mathf.clamp(tbl.x, 0, Math.max(0, W - tbl.getWidth()));
      var cy = Mathf.clamp(tbl.y, 0, Math.max(0, H - tbl.getHeight()));
      if(cx != tbl.x || cy != tbl.y) tbl.setPosition(cx, cy);
    };
    return st;
  }

  function resetBar(){
    S.barMin = false;
    Core.settings.put("mt-min", false);
    holder.setPosition(8, Core.graphics.getHeight() * 0.5);
    Core.settings.put("mt-pos", holder.x + "," + holder.y);
    buildBar();
    try{ holder.remove(); Vars.ui.hudGroup.addChild(holder); holder.toFront(); }catch(err){}
    holder.visible = true;
    toast("Quick bar restored (" + Math.round(holder.getWidth()) + "x" + Math.round(holder.getHeight()) + " at " + Math.round(holder.x) + "," + Math.round(holder.y) + ", attached: " + (holder.parent != null) + ")");
  }
  // ----- resource monitor: items, rates, core full, power -----
  var rateRef = {}, monAt = 0;
  function fmt(n){ n = Math.floor(n); return n >= 10000 ? (n / 1000).toFixed(1) + "k" : String(n); }

  // power numbers are gathered a few buildings per frame, so a big base never causes a hitch
  var pw = {seqs: null, si: 0, i: 0, seen: {}, stored: 0, cap: 0, prod: 0, need: 0, any: false, doneAt: 0, text: "[lightgray]Power: reading..."};
  function powerStep(budget){
    var now = Time.millis();
    if(pw.seqs == null){
      if(pw.doneAt != 0 && now - pw.doneAt < 2000) return true;
      var team = Vars.player.team();
      pw.seqs = [];
      try{ pw.seqs.push(Vars.indexer.getFlagged(team, BlockFlag.battery)); }catch(err){}
      try{ pw.seqs.push(Vars.indexer.getFlagged(team, BlockFlag.generator)); }catch(err){}
      pw.si = 0; pw.i = 0; pw.seen = {}; pw.stored = 0; pw.cap = 0; pw.prod = 0; pw.need = 0; pw.any = false;
    }
    while(budget > 0 && pw.si < pw.seqs.length){
      var sq = pw.seqs[pw.si];
      if(pw.i >= sq.size){ pw.si++; pw.i = 0; continue; }
      var b = sq.get(pw.i);
      pw.i++; budget--;
      try{
        if(b == null || b.power == null || b.power.graph == null) continue;
        var g = b.power.graph;
        var key = String(g.hashCode());
        if(pw.seen[key]) continue;
        pw.seen[key] = true;
        pw.any = true;
        pw.stored += g.getBatteryStored();
        pw.cap += g.getTotalBatteryCapacity();
        pw.prod += g.getLastPowerProduced() * 60;
        pw.need += g.getLastPowerNeeded() * 60;
      }catch(err){}
    }
    if(pw.si >= pw.seqs.length){
      if(!pw.any) pw.text = "[lightgray]Power: none";
      else{
        var net = pw.prod - pw.need;
        pw.text = "Power " + (net >= 0 ? "[green]+" : "[scarlet]") + fmt(net) + "[lightgray]/s[]  made " + fmt(pw.prod) + "  used " + fmt(pw.need) +
                  (pw.cap > 0 ? "\nBattery " + fmt(pw.stored) + "/" + fmt(pw.cap) + " [lightgray](" + Math.round(pw.stored / pw.cap * 100) + "%)[]" : "");
      }
      pw.doneAt = now;
      pw.seqs = null;
      return true;
    }
    return false;
  }
  function powerLine(){ return pw.text; }

  // current numbers for the monitor (used by the floating panel and by the Stats tab)
  function monData(){
    var core = null;
    try{ core = Vars.player.closestCore(); }catch(err){}
    if(core == null) return {l: "[lightgray]No core", r: "", p: powerLine()};
    var now = Time.millis(), cap = core.storageCapacity;
    var lines = [];
    eachOf(Vars.content.items(), it => {
      var amt = core.items.get(it);
      var ref = rateRef[it.id];
      if(ref == null){ ref = {amt: amt, t: now, rate: 0}; rateRef[it.id] = ref; }
      else if(now - ref.t >= 3000){ ref.rate = (amt - ref.amt) / ((now - ref.t) / 1000); ref.amt = amt; ref.t = now; }
      if(amt <= 0 && Math.abs(ref.rate) < 0.05) return;
      var ico = "";
      try{ ico = String(it.emoji()); }catch(err){}
      if(ico.length == 0) ico = String(it.name).substring(0, 3);
      var r = ref.rate;
      lines.push(ico + " " + fmt(amt) + (amt >= cap ? " [scarlet]FULL[]" : "") + " " + (r >= 0 ? "[green]+" : "[scarlet]") + r.toFixed(1) + "[lightgray]/s[]");
    });
    var half = Math.ceil(lines.length / 2);
    return {l: lines.slice(0, half).join("\n"), r: lines.slice(half).join("\n"), p: powerLine()};
  }

  var monL = null, monR = null, monP = null;
  function updateMon(){
    if(monL == null) return;
    var now = Time.millis();
    if(now - monAt < 1000) return;
    monAt = now;
    try{
      var d = monData();
      monL.setText(String(d.l)); monR.setText(String(d.r)); monP.setText(String(d.p));
    }catch(err){
      Log.err(err);
      monL.setText("[scarlet]Monitor error: " + err);
    }
    holder.pack();
  }

  // ----- coordinates seen in chat -----
  function openSpots(){
    spotsDlg.cont.clear();
    spotsDlg.cont.pane(mkCons(p => {
      p.check("Detect coordinates in chat", S.chatSpots, mkBoolc(v => { S.chatSpots = v; Core.settings.put("mt-spots", v); })).left().row();
      p.check("Fly my unit there instead of moving the camera", S.spotFly, mkBoolc(v => { S.spotFly = v; Core.settings.put("mt-spotfly", v); })).left().wrap().growX().row();
      p.add("[lightgray]Chat list: " + (chatReadOk === null ? "not checked yet" : (chatReadOk ? "readable" : "can't read it")) + "    Player messages seen: " + textsSeen).left().wrap().growX().row();
      if(gotoPos != null || viewPos != null) btn(p, "Go back (stop looking / flying there)", () => { gotoPos = null; viewBack(); spotsDlg.hide(); });
      if(chatSpots.length == 0) p.add("[lightgray]No coordinates seen in chat yet (like 100,169).").left().wrap().growX().row();
      for(var i = 0; i < chatSpots.length; i++){
        (function(sp){
          btn(p, "> " + sp.x + "," + sp.y + "   [lightgray]" + (sp.who || "Alert"), () => { goToSpot(sp); spotsDlg.hide(); });
        })(chatSpots[i]);
      }
    })).grow();
    spotsDlg.show();
  }
  // the small "chat spots" button on the quick bar
  function spotClick(){
    if(gotoPos != null || viewPos != null){ gotoPos = null; viewBack(); toast("Back to normal"); return; }
    if(chatSpots.length > 0 && Time.millis() - chatSpots[0].t < 60000) goToSpot(chatSpots[0]);
    else openSpots();
  }

  // ----- pickers -----
  function openPicker(){
    picker.cont.clear();
    picker.cont.pane(mkCons(p => {
      btn(p, "Anyone who is building", () => { S.targetId = -1; S.assist = true; picker.hide(); refresh(); });
      eachOf(Groups.player, q => {
        if(q == Vars.player || !sameTeam(q)) return;
        btn(p, dname(q) + (isOwnerUser(q) ? "  [gold](owner)" : (isModUser(q) ? "  [lightgray](Mobile Tools)" : "")) + (isTrusted(q) ? "  [gold]trusted[]" : ""), () => { S.targetId = q.id; S.assist = true; picker.hide(); refresh(); });
      });
    })).grow();
    picker.show();
  }

  function openRebuildPicker(){
    rebuildPicker.cont.clear();
    rebuildPicker.cont.pane(mkCons(p => {
      eachOf(Groups.player, q => {
        if(q == Vars.player || !sameTeam(q)) return;
        var nm = dname(q);
        btn(p, nm, () => {
          flagged[q.id] = nm;
          S.griefRebuild = true;
          var mine = removed.filter(r => r.pid == q.id);
          var n = (alive() && mine.length > 0) ? queueRebuild(mine) : 0;
          toast("Watching " + nm + (n > 0 ? ", added " + n + " to build planner" : ""));
          rebuildPicker.hide();
          refresh();
        });
      });
    })).grow();
    rebuildPicker.show();
  }

  function openUnitPicker(){
    unitPicker.cont.clear();
    unitPicker.cont.pane(mkCons(p => {
      btn(p, "None (don't switch)", () => { S.wantUnit = ""; unitPicker.hide(); refresh(); });
      eachOf(Vars.content.units(), t => {
        try{ if(t.internal || !t.unlockedNow()) return; }catch(err){}
        btn(p, t.localizedName, () => { S.wantUnit = t.name; lastSwitch = 0; unitPicker.hide(); refresh(); });
      });
    })).grow();
    unitPicker.show();
  }

  // ----- tabs -----
  function tabHelp(p){
    section(p, "Help builders", "Copies what another player is building and builds it with them. Only players on your team.");
    toggle(p, "Help builders", "assist");
    var tp = S.targetId == -1 ? null : Groups.player.getByID(S.targetId);
    btn(p, "Helping: " + (tp == null ? "anyone who is building" : dname(tp)) + " (tap to change)", openPicker);
    more(p, "help", () => {
    btn(p, "Only help builders within " + (S.helpTiles >= 9999 ? "any distance" : S.helpTiles + " tiles") + " of me (tap to change)", () => {
      S.helpTiles = HELP_DIST[(HELP_DIST.indexOf(S.helpTiles) + 1) % HELP_DIST.length];
      refresh();
    });
    var cores = alive() ? Vars.player.team().cores() : null;
    if(cores != null){
      var tp = S.targetId != -1 ? Groups.player.getByID(S.targetId) : null;
      if(tp == null && lastTargetId != -1) tp = Groups.player.getByID(lastTargetId);
      if(tp != null && tp.dead()) tp = null;
      var nearest = tp != null ? coreNear(tp.unit().x, tp.unit().y) : null;
      p.add("Your team's cores (" + cores.size + "):").left().row();
      for(var ci = 0; ci < cores.size; ci++){
        var co = cores.get(ci);
        var line = "@" + co.tileX() + "," + co.tileY();
        if(tp != null) line += " - " + Math.round(Mathf.dst(co.x, co.y, tp.unit().x, tp.unit().y) / 8) + " tiles from " + dname(tp);
        if(nearest == co) line = "[green]" + line + " (closest)[]";
        p.add(line).left().wrap().growX().row();
      }
    }
    p.add("Movement while helping:").left().row();
    for(var hm = 0; hm < HELP_MOVES.length; hm++){
      (function(i){
        btn(p, (S.helpMove == i ? "[accent]> " : "") + HELP_MOVES[i], () => {
          S.helpMove = i;
          Core.settings.put("mt-helpmove", String(i));
          refresh();
        });
      })(hm);
    }
    slide(p, "Circle / shape speed (% of unit speed)", "helpSpin", 10, 100, 5);
    slide(p, "Speed going to them (% of unit speed)", "helpTravel", 20, 100, 5);
    slide(p, "Circle / shape radius (tiles)", "orbit", 3, 30, 1);
    slide(p, "Distance beside / behind (tiles)", "escortDist", 3, 20, 1);
    btn(p, "Which of their blocks first: " + (S.lifo ? "the last one they queued" : "the one they are on") + " (tap to change)", () => {
      S.lifo = !S.lifo;
      Core.settings.put("mt-lifo", S.lifo);
      refresh();
    });
    toggle(p, "Shoot where they shoot", "copyShoot");
    toggle(p, "Respawn at the core nearest them if they are very far", "farReset");
    toggle(p, "Don't help other Mobile Tools users (when helping anyone)", "skipModUsers");
    p.check("When helping anyone: only help trusted people (set them in the Users tab)", S.helpTrusted, mkBoolc(v => { S.helpTrusted = v; Core.settings.put("mt-helptrust", v); })).left().wrap().growX().row();
    });
  }

  function tabMine(p){
    section(p, "Auto mine", "Mines ore and delivers it. Wall ores (Erekir units) work too.");
    toggle(p, "Auto mine", "mine");
    toggle(p, "Mine what the helped player mines", "mineMatch");
    toggle(p, "Circle around the ore while mining", "mineCircle");
    btn(p, "Mine item: " + MINE_CHOICES[S.mineIdx] + " (tap to change)", () => { S.mineIdx = (S.mineIdx + 1) % MINE_CHOICES.length; autoItem = null; curItemAt = 0; refresh(); });
    slide(p, "Speed flying to ore and core (% of unit speed)", "mineTravel", 20, 100, 5);
    slide(p, "Circle speed at the ore (% of unit speed)", "mineSpin", 10, 100, 5);
    slide(p, "Circle radius at the ore (tiles)", "mineOrbit", 1, 6, 1);
    slide(p, "Only mine within this many tiles of the core", "mineMaxTiles", 10, 500, 10);
    btn(p, "What can my unit mine here?", () => { Vars.ui.showInfoToast("This unit can mine: " + minableNow(), 5); });
  }

  function tabBuild(p){
    section(p, "Build planner", "Queue blocks as usual and your unit flies to them by itself.");
    toggle(p, "Fly to my build plans", "buildNav");
    toggle(p, "Rebuild destroyed blocks", "rebuild");
    section(p, "Tools");
    btn(p, "Undo last 10 builds", () => { if(alive()) undoLast(10); });
    btn(p, "Upgrade nearby (conveyor, walls, drills)", () => { if(alive()) upgradeNearby(); });
    btn(p, "Cancel all build plans", () => { if(alive()) me().clearBuilding(); });
  }

  function tabUnit(p){
    section(p, "Health", "Flies to the nearest repair point (or your core) when health is low.");
    toggle(p, "Heal when low health", "heal");
    btn(p, "Heal below " + S.healAt + "% health (tap to change)", () => { S.healAt = HEAL_AT[(HEAL_AT.indexOf(S.healAt) + 1) % HEAL_AT.length]; refresh(); });
    more(p, "unit", () => {
    section(p, "Speed", "Makes your unit faster. Servers may pull you back, it works best offline.");
    btn(p, "Speed: " + SPEEDS[S.speedIdx] + "x (tap to change)", () => { S.speedIdx = (S.speedIdx + 1) % SPEEDS.length; speedAt = 0; refresh(); });
    section(p, "Camera");
    toggle(p, "Follow myself (lock camera to my unit)", "camFollow");
    btn(p, "Center camera on me once", () => { if(alive()) Core.camera.position.set(me().x, me().y); });
    section(p, "Unit");
    btn(p, "Auto-switch unit: " + (S.wantUnit == "" ? "off" : S.wantUnit) + " (tap to change)", openUnitPicker);
    btn(p, "Fly to closest core", () => { S.goCore = true; });
    btn(p, "Cords In chat...", openSpots);
    btn(p, "Respawn", () => { try{ Call.unitClear(Vars.player); }catch(err){ Vars.player.clearUnit(); } });
    toggle(p, "Let me take over (pause automation while I touch)", "manualOverride");
    btn(p, "Show / reset the quick bar", resetBar);
    });
  }

  function tabStats(p){
    section(p, "Core items", "Net change per second over the last few seconds. FULL means the core is at capacity.");
    powerStep(100000);
    var d = monData();
    p.table(mkCons(t => {
      t.add(String(d.l)).left().top().padRight(24);
      t.add(String(d.r)).left().top();
    })).left().row();
    p.add(String(d.p)).left().padTop(8).row();
    btn(p, "Refresh", refresh);
  }

  function tabSquad(p){
    section(p, "Your units", "Select your own units, then order them. Orders go through the game's own Command mode, so it works online too.");
    p.add("[accent]" + sqOrder.length + "[] selected    mode: " + S.squadMode + (sqTapMode != null ? "    [scarlet](waiting for a tap)" : "")).left().row();
    btn(p, "Select units near me", () => { sqSelNearby(); refresh(); });
    btn(p, "Tap units on the map to select them", () => { sqTapMode = "select"; menu.hide(); toast("Tap your units to select/deselect. Open the menu to stop."); });
    btn(p, "Take units selected in Command mode", () => { sqSync(); refresh(); });
    btn(p, "Clear selection", () => { sqClear(); refresh(); });
    slide(p, "Select radius (tiles)", "squadRadius", 5, 80, 1);

    section(p, "Orders");
    btn(p, "Follow me", () => { S.squadMode = "follow"; sqAtk = null; refresh(); });
    btn(p, "Orbit around me", () => { S.squadMode = (S.squadMode == "orbit") ? "follow" : "orbit"; sqAtk = null; refresh(); });
    btn(p, "Hold position", () => { S.squadMode = "hold"; sqAtk = null; for(var i = 0; i < sqOrder.length; i++){ var c = sqCtl[sqOrder[i]]; if(c) c.hold = null; } refresh(); });
    btn(p, "Send to a spot (then tap the map)", () => { sqTapMode = "move"; menu.hide(); toast("Tap where your units should go"); });
    btn(p, "Attack a target (then tap it)", () => { sqTapMode = "attack"; menu.hide(); toast("Tap the enemy to attack"); });

    more(p, "squad", () => {
    section(p, "Shooting", "Your units pick the enemy closest to where you aim and attack it while you shoot.");
    p.check("Units shoot where I shoot", S.squadShoot, mkBoolc(v => { S.squadShoot = v; sqSave(); })).left().row();

    section(p, "Orbit");
    slide(p, "Orbit radius (tiles)", "squadOrbitR", 2, 40, 1);
    slide(p, "Orbit speed (deg/s)", "squadOrbitSpeed", 5, 240, 5);
    btn(p, "Reverse rotation direction", () => { S.squadOrbitDir = -S.squadOrbitDir; sqSave(); toast(S.squadOrbitDir > 0 ? "Counter-clockwise" : "Clockwise"); });

    section(p, "Formation (follow / send)", "Each unit gets its own spot, so units never bunch up.");
    btn(p, "Formation: " + S.squadForm + " (tap to change)", () => { S.squadForm = SQ_FORMS[(SQ_FORMS.indexOf(S.squadForm) + 1) % SQ_FORMS.length]; sqSave(); refresh(); });
    slide(p, "Spacing (tiles)", "squadSpacing", 1, 10, 0.5);
    slide(p, "Distance from me (tiles)", "squadDist", 1, 25, 1);

    section(p, "Command method");
    btn(p, "Command method: " + S.squadVia + " (tap to change)", () => { S.squadVia = S.squadVia == "game" ? "direct" : "game"; sqSave(); refresh(); });
    p.add("[lightgray]game: taps the target in the game's own Command mode. direct: sends the command packet itself.").left().wrap().growX().row();
    });
  }

  function tabGuard(p){
    section(p, "Anti grief", "Warns you in chat and can rebuild what other players remove.");
    var c = griefCounts();
    p.add("[green]" + c.built + " built[]  [yellow]" + c.planned + " in planner[]  [scarlet]" + c.missing + " missing[]").left().wrap().growX().row();
    btn(p, "Add all " + c.missing + " missing to build planner", () => {
      toast("Added " + queueRebuild(removed.slice()) + " to build planner");
      refresh();
    });
    if(c.planned > 0) btn(p, "Take the " + c.planned + " back out of the planner", () => { cancelRebuild(); refresh(); });
    var byPlayer = {};
    for(var k = 0; k < removed.length; k++){
      var rr = removed[k];
      if(rr.done || rr.planned) continue;
      if(byPlayer[rr.pid] == null) byPlayer[rr.pid] = {name: rr.name, list: []};
      byPlayer[rr.pid].list.push(rr);
    }
    for(var key in byPlayer){
      (function(g){
        btn(p, "Add " + g.list.length + " missing from " + g.name, () => {
          toast("Added " + queueRebuild(g.list.slice()) + " to build planner");
          refresh();
        });
      })(byPlayer[key]);
    }
    if(removed.length > 0){
      btn(p, "Refresh status", () => refresh());
      btn(p, "Clear built blocks from the list", () => { checkRemoved(); removed = removed.filter(r => !r.done); refresh(); });
      for(var m = removed.length - 1; m >= Math.max(0, removed.length - 15); m--){
        var it = removed[m];
        var st = it.done ? "[green]Built[]" : it.planned ? "[yellow]Planned[]" : "[scarlet]Missing[]";
        p.add(st + " " + it.block.localizedName + " @" + it.x + "," + it.y + " (" + it.name + ")").left().wrap().growX().row();
      }
    }
    var open = cuts.filter(c => stillCut(c));
    if(open.length > 0){
      btn(p, "Reconnect " + open.length + " cut power link(s)", () => { relink = open.slice(); toast("Reconnecting " + relink.length); });
      for(var q = open.length - 1; q >= Math.max(0, open.length - 10); q--)
        p.add("[orange]Cut[] node @" + open[q].x + "," + open[q].y + " (" + open[q].name + ")").left().wrap().growX().row();
    }
    for(var dn = 0; dn < dangers.length; dn++){
      (function(d){
        btn(p, "[scarlet]" + d.msg + "[] (tap to look)", () => { menu.hide(); goToSpot({x: d.x, y: d.y}); });
      })(dangers[dn]);
    }
    var changed = [];
    for(var key2 in cfgChanges) if(cfgStill(cfgChanges[key2])) changed.push(cfgChanges[key2]);
    toggle(p, "Warn when someone changes a sorter, unloader or bridge", "griefConfig");
    if(changed.length > 0){
      btn(p, "Put back all " + changed.length + " changed setting(s)", () => { cfgFix = changed.slice(); toast("Restoring " + cfgFix.length); });
      for(var h = 0; h < Math.min(changed.length, 10); h++){
        (function(c){
          btn(p, "Put back " + c.block.localizedName + " @" + c.x + "," + c.y + " (" + c.name + ")", () => { cfgFix.push(c); });
        })(changed[h]);
      }
    }
    toggle(p, "Auto votekick the remover when I rebuild their damage", "vkAuto");
    slide(p, "Blocks removed before votekicking", "vkMin", 3, 50, 1);
    p.add("Delete what these players build (tap to turn on or off):").left().wrap().growX().row();
    Groups.player.each(mkCons(o => {
      if(o == Vars.player || o.team() != Vars.player.team() || o.admin || isTrusted(o)) return;
      btn(p, (delFrom[o.id] ? "[scarlet]ON[] " : "") + dname(o), () => {
        if(delFrom[o.id]) delete delFrom[o.id]; else delFrom[o.id] = true;
        refresh();
      });
    }));
    var cost = rebuildCost();
    if(cost.length > 0){
      p.add("Cost to rebuild what's missing (core has):").left().row();
      for(var m2 = 0; m2 < cost.length; m2++){
        var it2 = cost[m2], short2 = it2.amount - it2.have;
        p.add(it2.item.localizedName + ": " + it2.amount + " (" + it2.have + ")" + (short2 > 0 ? " [scarlet]short " + short2 + "[]" : " [green]ok[]")).left().wrap().growX().row();
      }
    }
    if(griefLog.length == 0) p.add("No warnings yet").left().row();
    for(var j = 0; j < griefLog.length; j++) p.add(griefLog[j]).left().wrap().growX().row();
    more(p, "guard", () => {
    toggle(p, "Danger warnings (reactor near core or overheating)", "danger");
    toggle(p, "Warn on mass deconstruction (in chat)", "grief");
    var gl = GRIEF_LEVELS[S.griefLevel];
    btn(p, "Sensitivity: " + gl[2] + " (" + gl[0] + " blocks in " + (gl[1] / 1000) + "s) - tap to change", () => {
      S.griefLevel = (S.griefLevel + 1) % GRIEF_LEVELS.length;
      Core.settings.put("mt-gl", String(S.griefLevel));
      refresh();
    });
    toggle(p, "Also post warnings in public chat", "griefPublic");
    toggle(p, "Auto-rebuild what watched players remove", "griefRebuild");
    toggle(p, "...and rebuild what ANY other player removes", "griefAll");
    btn(p, "Watch a player (auto-rebuild what they remove from now on)", openRebuildPicker);
    for(var wk in flagged){
      (function(pid){
        btn(p, "Watching: " + flagged[pid] + " (tap to stop)", () => { delete flagged[pid]; refresh(); });
      })(wk);
    }
    toggle(p, "Show boxes on map (red missing, yellow planned, green built)", "griefMarks");
    toggle(p, "Warn when someone disconnects a power node", "griefLinks");
    });
  }

  function tabView(p){
    section(p, "Overlays");
    toggle(p, "My turret ranges", "turretRanges");
    toggle(p, "Enemy turret ranges", "enemyRanges");
    toggle(p, "Enemy unit ranges", "unitRanges");
    toggle(p, "Mark underpowered blocks", "power");
    section(p, "Performance", "Auto turns the extras (overlays, monitor) off while your FPS is low and back on when it recovers. The numbers under the bar show what the mod costs: average and worst frame in milliseconds.");
    btn(p, "Performance: " + (S.perfMode == "auto" ? "auto" : (S.perfMode == "lite" ? "always lite (extras off)" : "always full")) + " (tap to change)", () => {
      S.perfMode = S.perfMode == "auto" ? "lite" : (S.perfMode == "lite" ? "full" : "auto");
      Core.settings.put("mt-perf", S.perfMode);
      perfAt = 0;
      refresh();
    });
    section(p, "Monitors", "Shown under the quick bar (drag the bar to move it): every item in your core, how fast it changes, FULL warnings and power/battery.");
    p.check("Resource monitor (under the quick bar)", S.monitor, mkBoolc(v => { S.monitor = v; Core.settings.put("mt-mon", v); })).left().row();
    p.check("Show coordinates when I tap the map", S.coords, mkBoolc(v => { S.coords = v; Core.settings.put("mt-coords", v); })).left().row();
  }

  function tabUsers(p){
    section(p, "Mobile Tools users", "Found automatically when they use the mod. If it misses someone, tap them to mark them yourself. Marked players are never auto-helped.");
    p.add("[accent]You:[] " + dname(Vars.player) + ((S.owner || isOwnerName(Vars.player)) ? "  [gold](owner of Mobile Tools)" : "")).left().row();
    var tagMsg;
    if(!S.markName) tagMsg = "Name tag is off.";
    else if(nameTag == null) tagMsg = "Name tag not checked yet.";
    else if(!nameTag.ok) tagMsg = "[scarlet]Your name is too long for the tag[] (" + nameTag.base + " + " + nameTag.tag + " bytes, a server keeps 40). Shorten it in Settings > Game > Player name.";
    else tagMsg = "Name tag set (" + nameTag.base + " + " + nameTag.tag + " of 40 bytes). It reaches other players after you rejoin a server.";
    p.add("[lightgray]" + tagMsg).left().wrap().growX().row();
    if(S.markName && nameTag != null && !nameTag.ok){
      // colored names use many bytes; taking the colors out frees room for the tag
      btn(p, "Make room: remove color codes from my name", () => {
        var n0 = String(Core.settings.getString("name", ""));
        var base0 = stripTags(n0);
        var plain0 = String(Strings.stripColors(base0));
        if(plain0.length == 0){ toast("Couldn't simplify the name"); return; }
        if(String(Core.settings.getString("mt-name-backup", "")).length == 0) Core.settings.put("mt-name-backup", base0);
        Core.settings.put("name", plain0);
        try{ Vars.player.name = plain0; }catch(err){}
        applyNameMark();
        toast("Name simplified. Rejoin a server to apply it.");
        refresh();
      });
    }
    if(String(Core.settings.getString("mt-name-backup", "")).length > 0){
      btn(p, "Restore my original name", () => {
        var bk = String(Core.settings.getString("mt-name-backup", ""));
        Core.settings.put("name", bk);
        try{ Vars.player.name = bk; }catch(err){}
        Core.settings.put("mt-name-backup", "");
        applyNameMark();
        toast("Original name restored. Rejoin a server to apply it.");
        refresh();
      });
    }
    var any = false;
    eachOf(Groups.player, q => {
      if(q == Vars.player) return;
      any = true;
      var auto = modSeen[q.id] === true || String(q.name).indexOf(MARK) >= 0;
      var man = ignored[dname(q)] === true;
      var state = isOwnerUser(q) ? "[gold]Owner of Mobile Tools" : auto ? "[green]Mobile Tools (found automatically)" : (man ? "[accent]marked by you" : "[lightgray]not detected");
      var nm = dname(q), tkey = nm.toLowerCase(), isTr = trustedNames[tkey] === true;
      var label = nm + "  " + state + (isTr ? "  [gold]trusted[]" : "") + (hiddenCount(q.name) > 0 ? "  [lightgray](" + hiddenCount(q.name) + " hidden chars)" : "");
      p.table(mkCons(t => {
        t.button(label, mkRun(() => {
          if(auto) return;
          if(man) delete ignored[nm]; else ignored[nm] = true;
          saveMarked();
          refresh();
        })).growX().height(46).pad(2);
        t.button(isTr ? "[gold]trusted" : "trust", mkRun(() => {
          if(isTr) delete trustedNames[tkey]; else trustedNames[tkey] = true;
          saveTrusted();
          refresh();
        })).width(110).height(46).pad(2);
      })).growX().row();
    });
    if(!any) p.add("No other players here").left().row();
    section(p, "Trusted people", "Trusted players are never flagged by anti-grief, and Help can be limited to them. Tap trust next to a player above, or add a name here (it also works for people who are offline).");
    var tn = [];
    for(var tk in trustedNames) if(trustedNames[tk] === true) tn.push(tk);
    if(tn.length == 0) p.add("[lightgray]nobody yet").left().row();
    for(var ti = 0; ti < tn.length; ti++){
      (function(key){
        btn(p, "[gold]" + key + "[]   (tap to remove)", () => { delete trustedNames[key]; saveTrusted(); refresh(); });
      })(tn[ti]);
    }
    btn(p, "Add a name...", () => {
      try{
        Vars.ui.showTextInput("Add trusted person", "Player name (colors don't matter)", 40, "", mkCons(v => {
          var k = stripTags(Strings.stripColors(String(v))).trim().toLowerCase();
          if(k.length > 0){ trustedNames[k] = true; saveTrusted(); refresh(); }
        }));
      }catch(err){ toast("Couldn't open the text box"); }
    });
    section(p, "Detection", "Other Mobile Tools users spot you through an invisible tag in your player name. Nothing is sent to chat. The tag applies the next time you join a server.");
    p.check("Tag my name so other Mobile Tools users can see me (invisible, no chat message)", S.markName, mkBoolc(v => { S.markName = v; Core.settings.put("mt-mark", v); applyNameMark(); })).left().wrap().growX().row();
    p.check("Also announce myself with an invisible chat message (only if the name tag does not work)", S.announce, mkBoolc(v => { S.announce = v; Core.settings.put("mt-announce", v); })).left().wrap().growX().row();
    if(OWNER_BUILD) p.check("I own this mod (other Mobile Tools users see an owner badge next to my name)", S.owner, mkBoolc(v => { S.owner = v; Core.settings.put("mt-owner", v); applyNameMark(); pingDue = Time.millis() + 500; refresh(); })).left().wrap().growX().row();
  }

  // a whole group folded behind one button
  function group(p, id, label, fill){
    btn(p, label + (advOpen[id] ? " (hide)" : " >"), () => { advOpen[id] = !advOpen[id]; refresh(); });
    if(advOpen[id]) fill(p);
  }
  function tabWork(p){ tabBuild(p); tabMine(p); }
  function tabMyUnits(p){ tabUnit(p); group(p, "g-squad", "Command my other units", tabSquad); }
  function tabMore(p){
    section(p, "Auto ohno", "Sends the command in chat over and over while the Ohno button is on.");
    toggle(p, "Auto ohno", "ohno");
    btn(p, "Command: " + S.ohnoCmd + " (tap to change)", () => {
      Vars.ui.showTextInput("Auto ohno", "Chat command to send", 40, S.ohnoCmd, new Packages.arc.func.Cons({get: t => {
        var cmd = String(t).trim();
        if(cmd.charAt(0) == "/"){ S.ohnoCmd = cmd; refresh(); }
        else toast("The command has to start with /");
      }}));
    });
    slide(p, "Seconds between sends", "ohnoGap", 0.5, 10, 0.5);
    tabView(p);
    group(p, "g-stats", "Core items and power", tabStats);
    group(p, "g-users", "Trusted people and mod users", tabUsers);
  }

  var TABS = [["Help", tabHelp], ["Work", tabWork], ["Unit", tabMyUnits], ["Guard", tabGuard], ["More", tabMore]];

  function refresh(){
    menu.cont.clear();
    menu.cont.table(mkCons(tb => {
      for(var i = 0; i < TABS.length; i++){
        (function(idx){
          tb.button((S.tab == idx ? "[accent]" : "") + TABS[idx][0], mkRun(() => { S.tab = idx; refresh(); })).growX().height(44).pad(1);
        })(i);
      }
    })).growX().row();
    menu.cont.pane(mkCons(p => { TABS[S.tab][1](p); })).grow();
  }

  menu.shown(mkRun(() => { sqTapMode = null; refresh(); }));

  // entry in the game's own Settings screen (also a way to bring the quick bar back)
  try{
    var cat = mkCons(st => {
      st.button("Open Mobile Tools menu", mkRun(() => { try{ Vars.ui.settings.hide(); }catch(err){} refresh(); menu.show(); })).growX().height(50).pad(4).row();
      st.button("Show / reset the quick bar", mkRun(() => { resetBar(); })).growX().height(50).pad(4).row();
      st.button("Turn on the resource monitor", mkRun(() => { S.monitor = true; Core.settings.put("mt-mon", true); })).growX().height(50).pad(4).row();
    });
    var sIcon = ic("settings");
    if(sIcon != null) Vars.ui.settings.addCategory("Mobile Tools", sIcon, cat);
    else Vars.ui.settings.addCategory("Mobile Tools", cat);
  }catch(err){ Log.err(err); }

  // ----- quick bar on the HUD (drag it anywhere) -----
  buildBar();

  barDrag = makeDrag(holder, "mt-pos", 8, Core.graphics.getHeight() * 0.5);
  var lastPackedLen = -1, lastMon = S.monitor;
  holder.update(mkRun(() => {
    holder.visible = Vars.state.isGame();
    if(S.monitor != lastMon){ lastMon = S.monitor; Core.app.post(mkRun(() => buildBar())); }
    if(S.monitor && holder.visible && !lite){ powerStep(60); updateMon(); }
    if(spotBtn != null){
      var nowS = Time.millis();
      if(nowS - spotAt > 250){
        spotAt = nowS;
        var sp0 = chatSpots.length > 0 ? chatSpots[0] : null;
        var stxt;
        if(gotoPos != null) stxt = "[accent]going there... tap to stop";
        else if(viewPos != null) stxt = "[accent]looking there... tap to go back";
        else if(sp0 != null && nowS - sp0.t < 60000) stxt = "[accent]> go to " + sp0.x + "," + sp0.y;
        else stxt = "[lightgray]Cords In chat" + (chatSpots.length > 0 ? " (" + chatSpots.length + ")" : "");
        if(stxt != lastSpotTxt){ lastSpotTxt = stxt; spotBtn.setText(stxt); }
      }
    }
    if(statusCache.length != lastPackedLen){ lastPackedLen = statusCache.length; holder.pack(); }
    barDrag.tick();
  }));
  Vars.ui.hudGroup.addChild(holder);
  barRef = holder;
  Log.info("Mobile Tools: menu ready");
  }catch(err){
    Log.err(err);
    Vars.ui.showErrorMessage("Mobile Tools menu failed: " + err);
  }
});
