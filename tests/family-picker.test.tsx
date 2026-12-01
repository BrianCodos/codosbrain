import test from 'node:test';
import assert from 'node:assert/strict';
import { Window } from 'happy-dom';

test('family picker preserves profile selection and attributes actions to the chosen parent with photo fallback',async()=>{
 const window=new Window({url:'http://127.0.0.1:3030'});
 for(const key of ['window','document','HTMLElement','Event','MouseEvent','MutationObserver','navigator'])Object.defineProperty(globalThis,key,{value:(window as any)[key],configurable:true});
 const {render,fireEvent,cleanup}=await import('@testing-library/react');
 const {FamilyPicker}=await import('../src/family-picker.tsx');
 let profile='',actor='';
 try{
  const ui=render(<FamilyPicker children={[{id:'child',name:'Perfil',parentIds:['a','b']}]} selected="child" parents={[{uid:'a',displayName:'Ana',photoURL:'',email:''},{uid:'b',displayName:'Luis',photoURL:'/portrait.jpg',email:''}]} actor="a" onProfile={id=>profile=id} onActor={id=>actor=id}/>);
  assert.equal(ui.getByRole('button',{name:'Registrar como Ana'}).getAttribute('aria-pressed'),'true');
  fireEvent.click(ui.getByRole('button',{name:'Registrar como Luis'}));assert.equal(actor,'b');
  fireEvent.change(ui.getByLabelText('Perfil familiar'),{target:{value:'child'}});assert.equal(profile,'child');
  const photos=ui.container.querySelectorAll('img');assert.equal(photos[0].getAttribute('src'),'/avatars/caregiver-example.jpg');
  assert.equal(photos[1].getAttribute('src'),'/portrait.jpg');fireEvent.error(photos[1]);assert.equal(photos[1].getAttribute('src'),'/avatars/caregiver-example.jpg');
 }finally{cleanup();await window.happyDOM.close();}
});
