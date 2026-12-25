// Copies the KTX2 texture decoder of three.js into public/ without code built from strings. Our Content-Security-Policy forbids `new Function`, also inside workers.
// Run after an update of three: node tools/basis.mjs
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
const FROM = new URL('../node_modules/three/examples/jsm/libs/basis/', import.meta.url), TO = new URL('../public/assets/textures/basis/', import.meta.url);

/** Calls the wasm function with converted arguments, as the generated text did. */
const invoke = `function craftInvokerFunction(humanName,argTypes,classType,cppInvokerFunc,cppTargetFunc,isAsync){if(argTypes.length<2){throwBindingError("argTypes array size mismatch! Must at least get return value and 'this' types!")}
var isMethod=argTypes[1]!==null&&classType!==null,stack=usesDestructorStack(argTypes),ret=argTypes[0],returns=ret.name!=="void",types=argTypes.slice(2),n=types.length;
return createNamedFunction(humanName,function(...args){if(args.length!==n){throwBindingError("function "+humanName+" called with "+args.length+" arguments, expected "+n)}
var destructors=stack?[]:null,wired=isMethod?[argTypes[1]["toWireType"](destructors,this)]:[];for(var i=0;i<n;++i){wired.push(types[i]["toWireType"](destructors,args[i]))}
var rv=cppInvokerFunc(cppTargetFunc,...wired);if(stack){runDestructors(destructors)}else{var all=isMethod?argTypes.slice(1):types;for(var i=0;i<all.length;++i){if(all[i].destructorFunction!==null){all[i].destructorFunction(wired[i])}}}
if(returns){return ret["fromWireType"](rv)}})}`;
const caller = `var __emval_get_method_caller=(argCount,argTypes,kind)=>{var types=emval_lookupTypes(argCount,argTypes);var retType=types.shift();var invokerFunction=function(obj,func,destructorsRef,args){var offset=0,list=types.map(t=>{var v=t.readValueFromPointer(args+offset);offset+=t["argPackAdvance"];return v});
var rv=kind===1?new func(...list):kind===0?func.call(obj,...list):func.call(...list);if(!retType.isVoid){return emval_returnValue(retType,destructorsRef,rv)}};
return emval_addMethodCaller(createNamedFunction(\`methodCaller<(\${types.map(t=>t.name).join(", ")}) => \${retType.name}>\`,invokerFunction))};`;

let s = readFileSync(new URL('basis_transcoder.js', FROM), 'utf8');
function swap(from, to, text) { const a = s.indexOf(from), b = s.indexOf(to, a); if (a < 0 || b < 0 || s.indexOf(from, a + 1) >= 0) throw new Error(`The decoder has changed. Look at ${from}`); s = s.slice(0, a) + text + s.slice(b); }
swap('function newFunc(', 'var __embind_register_class_constructor=', invoke); swap('var __emval_get_method_caller=', 'var __emval_get_module_property=', caller);
if (/\bnewFunc\b|new Function|\bFunction\(|\beval\(/.test(s.replace(/\w+Function\(/g, ''))) throw new Error('The decoder still builds code from strings.');
writeFileSync(new URL('basis_transcoder.js', TO), `/* Basis Universal transcoder, Apache License 2.0, from three.js. Changed by tools/basis.mjs: calls into wasm use closures in place of new Function. */\n${s}`); copyFileSync(new URL('basis_transcoder.wasm', FROM), new URL('basis_transcoder.wasm', TO));
