import test from 'node:test'
import assert from 'node:assert/strict'
import {welcome} from '../cloud/welcome.js'
import {helpPage} from '../cloud/help.js'



test('DEV registration and streamer help remain optional, bilingual and command-only',()=>{
 for(const en of [false,true]){
  const guest=welcome('guest',en)
  assert.match(guest,/!poke join/)
  assert.doesNotMatch(guest,/!catch|!captura|tab=team/)
  assert.match(guest,/<dialog/)
  assert.doesNotMatch(guest,/!summon|<form/)
  const lang=en?'en':'es'
  assert.doesNotMatch(helpPage(lang,'',false),/sc-guide/)
  const content=helpPage(lang,'',true)
  assert.match(content,/Stream Companions\.exe/)
  assert.match(content,/1920 × 550/)
 }
})
test('community choice stays separate from the album',()=>{
 const html=welcome('choose',true)
 assert.match(html,/Choose community/)
 assert.doesNotMatch(html,/data-tutorial|data-sc-settings|data-sc-show/)
})
