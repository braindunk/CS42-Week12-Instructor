"use strict";

// client-side debug mode
const debugmode = true;

// global value for game dims
const game_width = 800;
const game_height = 600;

const config = {
  type: Phaser.AUTO,
  parent: 'phaser-example',
  backgroundColor: '#008000',
  width: game_width,
  height: game_height,
  scene: {
    preload: my_preload,
    create: my_create,
    update: my_update,
  }
};

let game = new Phaser.Game(config);

 // instantiate socket.io
let socket = io();
dodebug(socket);

// global variable for the data model from server for card game
let cardgame = null;

// global variable for player number
let player = 0;

// global variable for start_button game object
let start_button;

// global variables for game objects
let cardobjects, textobject, scoreobject1, scoreobject2;

function my_preload() {
  dodebug('my_preload');
  this.load.atlas('cards', 'cards.png', 'cards.json');
}

function my_create() {
  dodebug('my_create');
  
  // ui for game play
  cardobjects = this.add.group();
  for(let i=0; i<52; i++) {
    cardobjects.create(game_width/2, game_height/2, 'cards', 'back')
      .setInteractive();
      // .on('pointerup', click_card, this);
  }
  this.input.on('gameobjectup', click_card, this);
  
  // ui for starting game
  start_button = this.add.rectangle(game_width/2, game_height/2, game_width/4, game_height/8, 0x9966ff)
  	.setInteractive()
  	.on('pointerup', start_conn, this);
  start_button.setStrokeStyle(4, 0xefc53f);

  textobject = this.add.text(game_width/2, game_height/2, 'Click to start', { align: 'center' }).setOrigin(0.5,0.5);

  scoreobject1 = this.add.text(game_width/4, game_height/2, 'P1 0', { align: 'center' }).setOrigin(0.5,0.5);

  scoreobject2 = this.add.text(game_width/4*3, game_height/2, 'P2 0', { align: 'center' }).setOrigin(0.5,0.5);

  
}

function my_update() {
  
}

// starts game by sending 'init game' message from client to node.js server
function start_conn() {
  dodebug('start_conn');
  let conn = socket.emit( 'init game', '' );
  dodebug(conn);
}

// handler for receiving socket.io 'game start' message from server
socket.on('game start', (data) => {
  dodebug('game start');
  cardgame = data;
  if (cardgame.conn_p2 != '') {
    // player 2 so game ready to start
    player = 2;
    // start_button.alpha = 0;
    // start_button.disableInteractive();
  } else {
    // player 1 only so wait for p2
    player = 1;
    let scene = game.scene.getScenes()[0];
    let tween = scene.tweens.add({
      targets: start_button,
      alpha: { from: 1, to: 0 },
      ease: 'Linear',
      duration: 1000,
      repeat: -1,
      yoyo: true
    });
    textobject.setText('Waiting for player');
  }
  dodebug(player);
});

// handler for receiving socket.io 'game initialized' message from server
// receives entire cardgame object from server
socket.on('game initialized', (data) => {
  dodebug('game initialized');
  cardgame = data;
  dodebug(cardgame);
  if (cardgame.conn_p2 != '') {
    dodebug(start_button);
    let scene = game.scene.getScenes()[0];
    let tweens = scene.tweens.getTweensOf(start_button);
    if (tweens.length > 0) {
      tweens[0].stop();
    }
    start_button.alpha = 0;
    start_button.disableInteractive();
    // is a 2-player game already underway?
    if (player == 0) {
      textobject.setText('Game busy');
    } else {
      if ( cardgame.turn % 2 == (2-player) ) {
        turnyours();
      } else {
        turnother();
      }
    }
  }
});

// handler for receiving socket.io 'card drawn' message from server
// receives entire cardgame object from server
socket.on('card drawn', (data) => {
  dodebug('card drawn');
  if (player != 0) {
    // get updated turn, hand_p1, hand_p2 if this event came via other client action
    if ( cardgame.turn % 2 != (2-player) ) {
      cardgame.hand_p1 = data.hand_p1;
      cardgame.hand_p2 = data.hand_p2;
      rendercard(cardobjects.getChildren()[cardgame.turn-1], player==1 ? 2 : 1, cardgame.turn);
    }
    cardgame.turn = data.turn;
    cardgame.score_p1 = data.score_p1;
    cardgame.score_p2 = data.score_p2;
    scoreobject1.setText("P1 " + cardgame.score_p1);
    scoreobject2.setText("P2 " + cardgame.score_p2);
    if ( cardgame.turn % 2 == (2-player) ) {
      turnyours();
    } else {
      turnother();
    }
  }
});

// handler for receiving socket.io 'in progress' message from server
// meaning that a 2-player game has already started
socket.on('in progress', (data) => {
  dodebug('in progress');
  player = 0;
  textobject.setText('Game busy');
});

// UNUSED CURRENTLY
// handler for receiving socket.io 'sync game' message from server
// receives entire cardgame object from server
socket.on('sync game', (data) => {
  dodebug('sync game');
  cardgame = data;
  if ( cardgame.turn % 2 == (2-player) ) {
    turnyours();
  } else {
    turnother();
  }
});
          
function turnyours() {
  dodebug('your turn');
  textobject.setText('Your turn');
}

function turnother() {
  dodebug('other turn');
  textobject.setText('Other turn');
}

function rendercard(o, p, t) {
  dodebug('rendercard p' + p);
  // cardgame.deck is array of cards
  // { suit: 'Diamonds', facevalue: '10', framename: 'diamonds10' }
  dodebug(cardgame.deck[t-1]);
  o.setTexture('cards', cardgame.deck[t-1].framename);
  o.setDepth(t);
  let scene = game.scene.getScenes()[0];
  scene.tweens.add({
    targets: o,
    x: { from: o.x, to: 50 + (( t % 30 ) * 20) },
    y: { from: o.y, to: p==1 ? o.height / 2 : game_height - (o.height / 2) },
    ease: 'Linear',
    duration: 1500,
    repeat: 0,
    yoyo: false
  });
  
}

// handler for use click on any game object
function click_card(p, o, e) {
  dodebug('click_card');
  // is this the start button (a rectangle type)
  if (o.type != 'Rectangle') {
    // is it your turn?
    if ( cardgame.turn % 2 == (2-player) ) {
      rendercard(o, player, cardgame.turn);
      // add card to player hand simply by storing index position reference number
      // if you need to get an array of the elements in deck matching hand index array:
      // let resultArr = cardgame.hand_p1.map(i => cardgame.deck[i])
      if ( player == 1 ) {
        cardgame.hand_p1.push(cardgame.turn-1);
      } else {
        cardgame.hand_p2.push(cardgame.turn-1);
      }
      // cardgame.turn++;
      let conn = socket.emit( 'draw card', cardgame );
      dodebug(conn);
      // 
    }
  }
}

// utility function to allow toggling of all console logging
function dodebug(x) {
  if (debugmode) {
    console.log(x);
  }
}