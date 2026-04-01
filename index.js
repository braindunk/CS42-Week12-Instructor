/*
 * full-stack two-player network card game 
 * with server (node.js) and client (browser) codebase
 * index.js = server-side javascript run in node.js runtime to create server
 * public/script.js = client-side javascript run in browser with phaser.js library
 *
 * uses the following node.js packages requiring installation:
 * express
 * socket.io
 *
 * additional node.js modules:
 * path
 * http
 *
 * © copyright Ethan Wilde, 2022
 *
 */

// dependencies on node modules/packages
const express   = require('express');
const path      = require('path');
const app       = express();
const http      = require('http').createServer(app);
const io        = require('socket.io')(http);
const port      = process.env.PORT || 5000;

// server-side debug mode
const debugmode = true;

// data model for a game
const CardGame = function() {
  this.conn_p1 = '';
  this.conn_p2 = '';
  this.name_p1 = 'Player 1';
  this.name_p2 = 'Player 2';
  this.deck = [];
  this.hand_p1 = [];
  this.hand_p2 = [];
  this.score_p1 = 0;
  this.score_p2 = 0;
  this.turn = 1;
};

// track if game has started yet or not
let gamestate = 0;

// global for game in play
let gamestarting = {};

// create socket to allow connections with socket.io
io.on('connect', (socket) => {
  // capture new client connection id
  let client_id = socket.client.id;
  dodebug(client_id);

  // our client-server dialogue relies on a shared set of events emitted + received
  // init game: sent by client to server to initialize game, responds to client game start
  // receives player name as parameter x
  socket.on('init game', (x) => {
    // toggle gamestate to track game start progress for 2-player game
    gamestate++;
    dodebug(gamestate);
    
    if (gamestate == 1) {
      // brand new game (just p1 so far)
      gamestarting = new CardGame;
      // set up card deck
      build_deck(gamestarting);
      gamestarting.conn_p1 = client_id;
      if (x.length > 0) {
        gamestarting.name_p1 = x;
      }
      // socket.emit to just current conn to communicate that player details
      socket.emit( 'game start', gamestarting );
      // io.emit to all players to send fully initialized game object
      io.emit( 'game initialized', gamestarting );
    } else if (gamestate == 2) {
      // new game (now with p1 + p2)
      gamestarting.conn_p2 = client_id;
      if (x.length > 0) {
        gamestarting.name_p2 = x;
      }
      // socket.emit to just current conn to communicate that player details
      socket.emit( 'game start', gamestarting );
      // io.emit to all players to send fully initialized game object
      io.emit( 'game initialized', gamestarting );
    } else {
      // socket.emit to say game already in progress
      socket.emit( 'in progress', gamestarting );
    }
  });

  // draw card: sent by client whose completed their turn and updated the game object
  // receives game object as parameter x
  socket.on('draw card', (x) => {
    if (x.turn) {
      // check if player 2 drawing, if so, time to calc score by compare of last two cards
      if (x.turn % 2 == 0) {
        let c1 = gamestarting.deck[x.turn-2].comparevalue;
        let c2 = gamestarting.deck[x.turn-1].comparevalue;
        if (c1 > c2) {
          gamestarting.score_p1++;
        } else if (c2 > c1) {
          gamestarting.score_p2++;
        }
      }
      gamestarting.turn = x.turn + 1;
    }
    if (x.hand_p1) {
      gamestarting.hand_p1 = x.hand_p1;
    }
    if (x.hand_p2) {
      gamestarting.hand_p2 = x.hand_p2;
    }
    io.emit( 'card drawn', gamestarting );
    // io.emit( 'sync game', gamestarting );
  });
  
});

// deck creation
function build_deck(g) {
  // create data model for a 52-card deck of cards (no jokers) 
  let suits = ['Diamonds', 'Hearts', 'Spades', 'Clubs'];
  let facevalues = ['Ace', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King'];
  let comparevalues = [14, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  
  // build deck array
  for ( let s = 0; s < suits.length; s++ ) {
    for ( let v = 0; v < facevalues.length; v++ ) {
      g.deck.push( { suit: suits[s], facevalue: facevalues[v] , framename: suits[s].toLowerCase() + facevalues[v], comparevalue: comparevalues[v] } );
    }
  }

  shuffle(g.deck);

}

// utility function to randomly shuffle an array
// using Fisher-Yates shuffle: https://en.wikipedia.org/wiki/Fisher%E2%80%93Yates_shuffle
function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1)); // random index from 0 to i

    // swap elements array[i] and array[j]
    // we use "destructuring assignment" syntax to achieve that
    // same can be written as:
    // let t = array[i]; array[i] = array[j]; array[j] = t
    [array[i], array[j]] = [array[j], array[i]];
  }
}
// utility function to allow toggling of all console logging
function dodebug(x) {
  if (debugmode) {
    console.log(x);
  }
}

// set express to use static folder named 'public'
app.use( express.static(path.join(__dirname, 'public'), {extensions: ['html', 'htm']}) );

// start the http server
http.listen(port, () => console.log(`Server is listening on port ${port}`));