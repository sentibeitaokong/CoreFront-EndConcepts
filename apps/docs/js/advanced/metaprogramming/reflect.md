# Reflect

Reflect 是 ES6 引入的内置对象，提供了一组与 JavaScript 内部方法（internal methods）一一对应的静态函数。这些内部方法是引擎执行对象操作时实际调用的底层逻辑，例如属性查找、赋值。

## 1. Reflect概述

`Reflect`对象与`Proxy`对象一样，是 ES6 为操作对象而提供的新 API，设计目的有以下几点。

（1）将`Object`对象上一些明显属于语言内部的方法（比如`Object.defineProperty`）放到`Reflect`对象上。现阶段某些方法在两者上并存，未来的新方法将只部署在`Reflect`对象上。

（2）修改某些`Object`方法的返回结果，让其变得更合理。比如`Object.defineProperty(obj, name, desc)`在无法定义属性时会抛出错误，而`Reflect.defineProperty(obj, name, desc)`则返回`false`。

```js
// 老写法
try {
  Object.defineProperty(target, property, attributes)
  // success
} catch (e) {
  // failure
}

// 新写法
if (Reflect.defineProperty(target, property, attributes)) {
  // success
} else {
  // failure
}
```

（3）让`Object`操作都变成函数行为。`name in obj`和`delete obj[name]`这类命令式操作，改由`Reflect.has(obj, name)`和`Reflect.deleteProperty(obj, name)`以函数形式完成。

```js
// 老写法
'assign' in Object // true

// 新写法
Reflect.has(Object, 'assign') // true
```

（4）`Reflect`对象的方法与`Proxy`对象的方法一一对应，只要是`Proxy`对象的方法，就能在`Reflect`对象上找到对应的方法。这让`Proxy`对象可以方便地调用对应的`Reflect`方法完成默认行为，作为修改行为的基础——不管`Proxy`怎么修改默认行为，你总可以在`Reflect`上获取默认行为。

```js
new Proxy(target, {
  set: function (target, name, value, receiver) {
    var success = Reflect.set(target, name, value, receiver)
    if (success) {
      console.log('property ' + name + ' on ' + target + ' set to ' + value)
    }
    return success
  },
})
```

上面代码中，`Proxy`拦截`target`对象的属性赋值行为，用`Reflect.set`把值赋给对象的属性，确保原有的行为得以完成，然后再部署额外的功能。

下面是另一个例子。

```js
var loggedObj = new Proxy(obj, {
  get(target, name) {
    console.log('get', target, name)
    return Reflect.get(target, name)
  },
  deleteProperty(target, name) {
    console.log('delete' + name)
    return Reflect.deleteProperty(target, name)
  },
  has(target, name) {
    console.log('has' + name)
    return Reflect.has(target, name)
  },
})
```

上面代码中，每一个拦截操作（`get`、`deleteProperty`、`has`）内部都调用对应的`Reflect`方法，保证原生行为正常执行，附加的工作只是输出一行日志。

有了`Reflect`对象以后，很多操作会更易读。

```js
// 老写法
Function.prototype.apply.call(Math.floor, undefined, [1.75]) // 1

// 新写法
Reflect.apply(Math.floor, undefined, [1.75]) // 1
```

## 2. Reflect的静态方法

`Reflect`对象一共有 13 个静态方法。

[width(40,33,27)]

| 静态方法                                         | 说明                                                        | 对应的写法                                                       |
| :----------------------------------------------- | :---------------------------------------------------------- | :--------------------------------------------------------------- |
| `Reflect.apply(target, thisArg, args)`           | 绑定`this`对象后执行给定函数。                              | `Function.prototype.apply.call(func, thisArg, args)`             |
| `Reflect.construct(target, args)`                | 不使用`new`来调用构造函数。                                 | `new target(...args)`                                            |
| `Reflect.get(target, name, receiver)`            | 查找并返回`target`对象的`name`属性，没有则返回`undefined`。 | `target[name]`                                                   |
| `Reflect.set(target, name, value, receiver)`     | 设置`target`对象的`name`属性等于`value`。                   | `target[name] = value`                                           |
| `Reflect.defineProperty(target, name, desc)`     | 为对象定义属性。                                            | `Object.defineProperty`                                          |
| `Reflect.deleteProperty(target, name)`           | 删除对象的属性。                                            | `delete obj[name]`                                               |
| `Reflect.has(target, name)`                      | 判断属性是否存在。                                          | `name in obj`                                                    |
| `Reflect.ownKeys(target)`                        | 返回对象的所有属性。                                        | `Object.getOwnPropertyNames`与`Object.getOwnPropertySymbols`之和 |
| `Reflect.isExtensible(target)`                   | 返回一个布尔值，表示当前对象是否可扩展。                    | `Object.isExtensible`                                            |
| `Reflect.preventExtensions(target)`              | 让一个对象变为不可扩展，返回布尔值表示是否操作成功。        | `Object.preventExtensions`                                       |
| `Reflect.getOwnPropertyDescriptor(target, name)` | 得到指定属性的描述对象。                                    | `Object.getOwnPropertyDescriptor`                                |
| `Reflect.getPrototypeOf(target)`                 | 读取对象的`__proto__`属性。                                 | `Object.getPrototypeOf`                                          |
| `Reflect.setPrototypeOf(target, proto)`          | 设置目标对象的原型，返回布尔值表示是否设置成功。            | `Object.setPrototypeOf`                                          |

### Reflect.get(target, name, receiver)

`Reflect.get`方法查找并返回`target`对象的`name`属性，如果没有该属性，则返回`undefined`。

```js
var myObject = {
  foo: 1,
  bar: 2,
  get baz() {
    return this.foo + this.bar
  },
}

Reflect.get(myObject, 'foo') // 1
Reflect.get(myObject, 'bar') // 2
Reflect.get(myObject, 'baz') // 3
```

如果`name`属性部署了读取函数（getter），则读取函数的`this`绑定`receiver`。

```js
var myObject = {
  foo: 1,
  bar: 2,
  get baz() {
    return this.foo + this.bar
  },
}

var myReceiverObject = {
  foo: 4,
  bar: 4,
}

Reflect.get(myObject, 'baz', myReceiverObject) // 8
```

如果第一个参数不是对象，`Reflect.get`方法会报错。

```js
Reflect.get(1, 'foo') // 报错
Reflect.get(false, 'foo') // 报错
```

### Reflect.set(target, name, value, receiver)

`Reflect.set`方法设置`target`对象的`name`属性等于`value`。

```js
var myObject = {
  foo: 1,
  set bar(value) {
    return (this.foo = value)
  },
}

myObject.foo // 1

Reflect.set(myObject, 'foo', 2)
myObject.foo // 2

Reflect.set(myObject, 'bar', 3)
myObject.foo // 3
```

如果`name`属性设置了赋值函数，则赋值函数的`this`绑定`receiver`。

```js
var myObject = {
  foo: 4,
  set bar(value) {
    return (this.foo = value)
  },
}

var myReceiverObject = {
  foo: 0,
}

Reflect.set(myObject, 'bar', 1, myReceiverObject)
myObject.foo // 4
myReceiverObject.foo // 1
```

注意，如果 `Proxy`对象和 `Reflect`对象联合使用，前者拦截赋值操作、后者完成默认行为，而且传入了`receiver`，那么`Reflect.set`会触发`Proxy.defineProperty`拦截。

```js
let p = {
  a: 'a',
}

let handler = {
  set(target, key, value, receiver) {
    console.log('set')
    Reflect.set(target, key, value, receiver)
  },
  defineProperty(target, key, attribute) {
    console.log('defineProperty')
    Reflect.defineProperty(target, key, attribute)
  },
}

let obj = new Proxy(p, handler)
obj.a = 'A'
// set
// defineProperty
```

上面代码中，`Proxy.set`拦截里使用了`Reflect.set`并传入了`receiver`，因此触发了`Proxy.defineProperty`拦截。这是因为`Proxy.set`的`receiver`参数总是指向当前的 `Proxy`实例（即上例的`obj`），而`Reflect.set`一旦传入`receiver`，就会把属性赋值到`receiver`（即`obj`）上面，从而触发`defineProperty`拦截；不传`receiver`就不会触发。

```js
let p = {
  a: 'a',
}

let handler = {
  set(target, key, value, receiver) {
    console.log('set')
    Reflect.set(target, key, value)
  },
  defineProperty(target, key, attribute) {
    console.log('defineProperty')
    Reflect.defineProperty(target, key, attribute)
  },
}

let obj = new Proxy(p, handler)
obj.a = 'A'
// set
```

如果第一个参数不是对象，`Reflect.set`会报错。

```js
Reflect.set(1, 'foo', {}) // 报错
Reflect.set(false, 'foo', {}) // 报错
```

### Reflect.has(obj, name)

`Reflect.has`方法对应`name in obj`里面的`in`运算符。

```js
var myObject = {
  foo: 1,
}

// 旧写法
'foo' in myObject // true

// 新写法
Reflect.has(myObject, 'foo') // true
```

如果`Reflect.has()`方法的第一个参数不是对象，会报错。

### Reflect.deleteProperty(obj, name)

`Reflect.deleteProperty`方法等同于`delete obj[name]`，用于删除对象的属性。

```js
const myObj = { foo: 'bar' }

// 旧写法
delete myObj.foo

// 新写法
Reflect.deleteProperty(myObj, 'foo')
```

该方法返回一个布尔值。如果删除成功，或者被删除的属性不存在，返回`true`；删除失败，被删除的属性依然存在，返回`false`。

如果`Reflect.deleteProperty()`方法的第一个参数不是对象，会报错。

### Reflect.construct(target, args)

`Reflect.construct`方法等同于`new target(...args)`，这提供了一种不使用`new`，来调用构造函数的方法。

```js
function Greeting(name) {
  this.name = name
}

// new 的写法
const instance = new Greeting('张三')

// Reflect.construct 的写法
const instance = Reflect.construct(Greeting, ['张三'])
```

如果`Reflect.construct()`方法的第一个参数不是函数，会报错。

### Reflect.getPrototypeOf(obj)

`Reflect.getPrototypeOf`方法用于读取对象的`__proto__`属性，对应`Object.getPrototypeOf(obj)`。

```js
const myObj = new FancyThing()

// 旧写法
Object.getPrototypeOf(myObj) === FancyThing.prototype

// 新写法
Reflect.getPrototypeOf(myObj) === FancyThing.prototype
```

`Reflect.getPrototypeOf`和`Object.getPrototypeOf`的一个区别是，如果参数不是对象，`Object.getPrototypeOf`会将这个参数转为对象，然后再运行，而`Reflect.getPrototypeOf`会报错。

```js
Object.getPrototypeOf(1) // Number {[[PrimitiveValue]]: 0}
Reflect.getPrototypeOf(1) // 报错
```

### Reflect.setPrototypeOf(obj, newProto)

`Reflect.setPrototypeOf`方法用于设置目标对象的原型（prototype），对应`Object.setPrototypeOf(obj, newProto)`方法。它返回一个布尔值，表示是否设置成功。

```js
const myObj = {}

// 旧写法
Object.setPrototypeOf(myObj, Array.prototype)

// 新写法
Reflect.setPrototypeOf(myObj, Array.prototype)

myObj.length // 0
```

如果无法设置目标对象的原型（比如，目标对象禁止扩展），`Reflect.setPrototypeOf`方法返回`false`。

```js
Reflect.setPrototypeOf({}, null)
// true
Reflect.setPrototypeOf(Object.freeze({}), null)
// false
```

如果第一个参数不是对象，`Object.setPrototypeOf`会返回第一个参数本身，而`Reflect.setPrototypeOf`会报错。

```js
Object.setPrototypeOf(1, {})
// 1

Reflect.setPrototypeOf(1, {})
// TypeError: Reflect.setPrototypeOf called on non-object
```

如果第一个参数是`undefined`或`null`，`Object.setPrototypeOf`和`Reflect.setPrototypeOf`都会报错。

```js
Object.setPrototypeOf(null, {})
// TypeError: Object.setPrototypeOf called on null or undefined

Reflect.setPrototypeOf(null, {})
// TypeError: Reflect.setPrototypeOf called on non-object
```

### Reflect.apply(func, thisArg, args)

`Reflect.apply`方法等同于`Function.prototype.apply.call(func, thisArg, args)`，用于绑定`this`对象后执行给定函数。

一般来说，绑定函数的`this`对象可以写成`fn.apply(obj, args)`；但如果函数定义了自己的`apply`方法，就只能写成`Function.prototype.apply.call(fn, obj, args)`，用`Reflect`对象可以简化这种操作。

```js
const ages = [11, 33, 12, 54, 18, 96]

// 旧写法
const youngest = Math.min.apply(Math, ages)
const oldest = Math.max.apply(Math, ages)
const type = Object.prototype.toString.call(youngest)

// 新写法
const youngest = Reflect.apply(Math.min, Math, ages)
const oldest = Reflect.apply(Math.max, Math, ages)
const type = Reflect.apply(Object.prototype.toString, youngest, [])
```

### Reflect.defineProperty(target, propertyKey, attributes)

`Reflect.defineProperty`方法基本等同于`Object.defineProperty`，用来为对象定义属性。未来，后者会被逐渐废除，请从现在开始就使用`Reflect.defineProperty`代替它。

```js
function MyDate() {
  /*…*/
}

// 旧写法
Object.defineProperty(MyDate, 'now', {
  value: () => Date.now(),
})

// 新写法
Reflect.defineProperty(MyDate, 'now', {
  value: () => Date.now(),
})
```

如果`Reflect.defineProperty`的第一个参数不是对象，就会抛出错误，比如`Reflect.defineProperty(1, 'foo')`。

这个方法可以与`Proxy.defineProperty`配合使用。

```js
const p = new Proxy(
  {},
  {
    defineProperty(target, prop, descriptor) {
      console.log(descriptor)
      return Reflect.defineProperty(target, prop, descriptor)
    },
  },
)

p.foo = 'bar'
// {value: "bar", writable: true, enumerable: true, configurable: true}

p.foo // "bar"
```

### Reflect.getOwnPropertyDescriptor(target, propertyKey)

`Reflect.getOwnPropertyDescriptor`基本等同于`Object.getOwnPropertyDescriptor`，用于得到指定属性的描述对象，将来会替代掉后者。

```js
var myObject = {}
Object.defineProperty(myObject, 'hidden', {
  value: true,
  enumerable: false,
})

// 旧写法
var theDescriptor = Object.getOwnPropertyDescriptor(myObject, 'hidden')

// 新写法
var theDescriptor = Reflect.getOwnPropertyDescriptor(myObject, 'hidden')
```

`Reflect.getOwnPropertyDescriptor`和`Object.getOwnPropertyDescriptor`的一个区别是，如果第一个参数不是对象，`Object.getOwnPropertyDescriptor(1, 'foo')`不报错，返回`undefined`，而`Reflect.getOwnPropertyDescriptor(1, 'foo')`会抛出错误，表示参数非法。

### Reflect.isExtensible (target)

`Reflect.isExtensible`方法对应`Object.isExtensible`，返回一个布尔值，表示当前对象是否可扩展。

```js
const myObject = {}

// 旧写法
Object.isExtensible(myObject) // true

// 新写法
Reflect.isExtensible(myObject) // true
```

如果参数不是对象，`Object.isExtensible`会返回`false`，因为非对象本来就是不可扩展的，而`Reflect.isExtensible`会报错。

```js
Object.isExtensible(1) // false
Reflect.isExtensible(1) // 报错
```

### Reflect.preventExtensions(target)

`Reflect.preventExtensions`对应`Object.preventExtensions`方法，用于让一个对象变为不可扩展。它返回一个布尔值，表示是否操作成功。

```js
var myObject = {}

// 旧写法
Object.preventExtensions(myObject) // Object {}

// 新写法
Reflect.preventExtensions(myObject) // true
```

如果参数不是对象，`Object.preventExtensions`在 ES5 环境报错，在 ES6 环境返回传入的参数，而`Reflect.preventExtensions`会报错。

```js
// ES5 环境
Object.preventExtensions(1) // 报错

// ES6 环境
Object.preventExtensions(1) // 1

// 新写法
Reflect.preventExtensions(1) // 报错
```

### Reflect.ownKeys (target)

`Reflect.ownKeys`方法用于返回对象的所有属性，基本等同于`Object.getOwnPropertyNames`与`Object.getOwnPropertySymbols`之和。

```js
var myObject = {
  foo: 1,
  bar: 2,
  [Symbol.for('baz')]: 3,
  [Symbol.for('bing')]: 4,
}

// 旧写法
Object.getOwnPropertyNames(myObject)
// ['foo', 'bar']

Object.getOwnPropertySymbols(myObject)
//[Symbol(baz), Symbol(bing)]

// 新写法
Reflect.ownKeys(myObject)
// ['foo', 'bar', Symbol(baz), Symbol(bing)]
```

如果`Reflect.ownKeys()`方法的第一个参数不是对象，会报错。

## 3. 使用 Proxy 实现观察者模式

观察者模式（Observer mode）指的是函数自动观察数据对象，一旦对象有变化，函数就会自动执行。

```js
const person = observable({
  name: '张三',
  age: 20,
})

function print() {
  console.log(`${person.name}, ${person.age}`)
}

observe(print)
person.name = '李四'
// 输出
// 李四, 20
```

上面代码中，数据对象`person`是观察目标，函数`print`是观察者。

下面用 Proxy 写一个观察者模式的最简单实现，即实现`observable`和`observe`这两个函数：`observable`返回原始对象的 Proxy 代理，拦截赋值操作并触发充当观察者的各个函数。

```js
const queuedObservers = new Set()

const observe = fn => queuedObservers.add(fn)
const observable = obj => new Proxy(obj, { set })

function set(target, key, value, receiver) {
  const result = Reflect.set(target, key, value, receiver)
  queuedObservers.forEach(observer => observer())
  return result
}
```

## 4. 结论

- **`Proxy` 的好伙伴**: `Reflect` 是为 `Proxy` 量身定做的，它提供了一套安全、可靠的方式来执行被拦截操作的默认行为。
- **函数式编程风格**: 它将命令式的对象操作转变为函数调用，使代码风格更加统一。
- **更健壮的错误处理**: 通过返回布尔值而不是抛出错误，`Reflect` 让你能用更流畅的方式（如 `if` 语句）来处理操作失败的情况。

## 5. 常见问题 (FAQ)

### 5.1 既然有 `Object` 上的方法，为什么还需要 `Reflect`？

**问题描述**:
很多 `Reflect` 的方法在 `Object` 上都有同名或类似功能的方法，例如 `Reflect.defineProperty` 和 `Object.defineProperty`，为什么需要重复？

**解答**:
`Reflect` 旨在成为未来语言内部方法的统一存放地，并提供更优的开发者体验。

- **更合理的返回值**：`Reflect.defineProperty` 失败时返回 `false`，`Object.defineProperty` 则抛出 `TypeError`。前者用简单的条件判断就能处理失败，后者需要 `try...catch`。
- **函数式替代操作符**：`Reflect.has` 和 `Reflect.deleteProperty` 将 `in` 和 `delete` 这两个命令式操作符变成了函数调用，使代码风格更统一。
- **职责分离**：`Object` 的职责是充当所有对象的基类与构造函数，`Reflect` 专注于提供与语言底层操作对应的 API，分工更清晰。

### 5.2 在 `Proxy` 的 `handler` 中，为什么必须使用 `Reflect`？

**问题描述**:
在 `Proxy` 的 `handler` 中，我可以直接操作 `target` 对象，比如 `target[prop]`，为什么推荐使用 `Reflect.get(target, prop, receiver)`？

**解答**:
这是 `Reflect` 最核心的用途。在 `Proxy` 陷阱中，使用 `Reflect` 不是强制的，但却是 **最佳实践**，主要原因是为了正确处理 `this` 指向（即 `receiver`）。

```javascript
const parent = {
  name: 'parent',
  get greeting() {
    return `hello, ${this.name}`
  },
}

// ❌ 不用 Reflect：直接返回 target[key]，getter 里的 this 是 target（parent）
const bad = new Proxy(parent, {
  get(target, key) {
    return target[key]
  },
})

// ✅ 用 Reflect：把 receiver 传下去，getter 里的 this 是 receiver
const good = new Proxy(parent, {
  get(target, key, receiver) {
    return Reflect.get(target, key, receiver)
  },
})

// 通过原型链访问时，receiver 是实际的调用方 child
const child1 = Object.create(bad)
child1.name = 'child'
const child2 = Object.create(good)
child2.name = 'child'

console.log(child1.greeting) // 输出 'hello, parent'：this 落到了 parent 上
console.log(child2.greeting) // 输出 'hello, child'：this 是 child
```

如果 `get` 中直接返回 `target[key]`，内部使用的 `this` 是 `parent` 而不是 `child`，访问器属性（`getter`）中就取不到正确的 `this`。使用 `Reflect.get` 并传入 `receiver`，可以确保 `getter` 中的 `this` 正确绑定。

### 5.3 `Reflect.has` 的 `non-object` 错误是什么？

**问题描述**:
调用 `Reflect.has()` 时，有时会遇到 `TypeError: Reflect.has called on non-object` 的错误。

**原因**:
`Reflect` 的许多方法（包括 `Reflect.has`）的第一个参数 `target` 必须是一个对象。如果你传入了原始类型的值（如 `null`, `undefined`, `number`, `string`, `boolean`），就会抛出这个类型错误。

**解决方案**:
在调用 `Reflect.has()` 之前，确保第一个参数是对象。

```javascript
const target = null
const prop = 'toString'

if (typeof target === 'object' && target !== null) {
  console.log(Reflect.has(target, prop))
} else {
  console.error('Target is not an object') // 错误会在这里被捕获
}
```
