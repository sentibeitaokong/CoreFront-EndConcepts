# Symbol

Symbol 是 ES6 引入的第七种原始数据类型，核心目的是创建独一无二的标识符，主要用于防止对象属性名冲突，以及通过“**知名 Symbol (Well-Known Symbols)**”修改语言内部的默认行为（元编程）。

## 1. Symbol 基础

### 1.1 创建 Symbol

Symbol 值通过`Symbol()`函数生成。对象的属性名因此可以有两种类型：原有的字符串，以及新增的 Symbol 类型。凡是属性名属于 Symbol 类型，就都是独一无二的，可以保证不会与其他属性名产生冲突。

```js
let s = Symbol()

typeof s
// "symbol"
```

注意，`Symbol()`函数前不能使用`new`命令，否则会报错，因为生成的 Symbol 是一个原始类型的值，不是对象。也正因为它不是对象，所以也不能添加属性。基本上，它是一种类似于字符串的数据类型。

`Symbol()`函数可以接受一个字符串作为参数，表示对 Symbol 实例的描述。这主要是为了在控制台显示，或者转为字符串时，比较容易区分。

```js
let s1 = Symbol('foo')
let s2 = Symbol('bar')

s1 // Symbol(foo)
s2 // Symbol(bar)

s1.toString() // "Symbol(foo)"
s2.toString() // "Symbol(bar)"
```

上面代码中，`s1`和`s2`是两个 Symbol 值。不加参数时它们在控制台的输出都是`Symbol()`，不利于区分；加上参数就等于为它们加了描述，输出时就能分清到底是哪一个。

如果 Symbol 的参数是一个对象，就会调用该对象的`toString()`方法，将其转为字符串，然后才生成一个 Symbol 值。

```js
const obj = {
  toString() {
    return 'abc'
  },
}
const sym = Symbol(obj)
sym // Symbol(abc)
```

注意，`Symbol()`函数的参数只是表示对当前 Symbol 值的描述，因此相同参数的`Symbol`函数的返回值是不相等的。

```js
// 没有参数的情况
let s1 = Symbol()
let s2 = Symbol()

s1 === s2 // false

// 有参数的情况
let s1 = Symbol('foo')
let s2 = Symbol('foo')

s1 === s2 // false
```

上面代码中，`s1`和`s2`都是`Symbol()`函数的返回值，而且参数相同，但是它们不相等。事实上，调用 100 次`Symbol()`会得到 100 个互不相等的值。

Symbol 值不能与其他类型的值进行运算，会报错。

```js
let sym = Symbol('My symbol')

console.log('your symbol is ' + sym)
// TypeError: can't convert symbol to string

console.log(`your symbol is ${sym}`)
// TypeError: can't convert symbol to string
```

但是，Symbol 值可以显式转为字符串。

```js
let sym = Symbol('My symbol')

String(sym) // 'Symbol(My symbol)'
sym.toString() // 'Symbol(My symbol)'
```

另外，Symbol 值也可以转为布尔值，但是不能转为数值。

```js
let sym = Symbol()
Boolean(sym) // true
!sym // false

if (sym) {
  // ...
}

Number(sym) // TypeError
sym + 2 // TypeError
```

**`Symbol.prototype.description`**

前面说过，`Symbol()`函数创建 Symbol 值时，可以用参数添加一个描述。

```js
const sym = Symbol('foo')
```

但是，读取这个描述需要将 Symbol 显式转为字符串，即下面的写法。

```js
const sym = Symbol('foo')

String(sym) // "Symbol(foo)"
sym.toString() // "Symbol(foo)"
```

上面的用法不太方便。[ES2019](https://github.com/tc39/proposal-Symbol-description) 提供了一个实例属性`description`，直接返回 Symbol 值的描述。

```js
const sym = Symbol('foo')

sym.description // "foo"
```

### 1.2 Symbol 作为对象属性

由于每一个 Symbol 值都是不相等的，这意味着只要 Symbol 值作为标识符，用于对象的属性名，就能保证不会出现同名的属性。这对于一个对象由多个模块构成的情况非常有用，能防止某一个键被不小心改写或覆盖。

```js
let mySymbol = Symbol()

// 第一种写法
let a = {}
a[mySymbol] = 'Hello!'

// 第二种写法
let a = {
  [mySymbol]: 'Hello!',
}

// 第三种写法
let a = {}
Object.defineProperty(a, mySymbol, { value: 'Hello!' })

// 以上写法都得到同样结果
a[mySymbol] // "Hello!"
```

上面代码通过方括号结构和`Object.defineProperty()`方法，将对象的属性名指定为一个 Symbol 值。

注意，Symbol 值作为对象属性名时，不能用点运算符。

```js
const mySymbol = Symbol()
const a = {}

a.mySymbol = 'Hello!'
a[mySymbol] // undefined
a['mySymbol'] // "Hello!"
```

上面代码中，点运算符后面总是字符串，所以不会读取`mySymbol`作为标识名所指代的那个值，导致`a`的属性名实际上是一个字符串，而不是一个 Symbol 值。

同理，在对象的内部，使用 Symbol 值定义属性时，Symbol 值必须放在方括号之中。

```js
let s = Symbol();

let obj = {
  [s]: function (arg) { ... }
};

obj[s](123);
```

上面代码中，如果`s`不放在方括号中，该属性的键名就是字符串`s`，而不是`s`所代表的那个 Symbol 值。

采用增强的对象写法，上面代码的`obj`对象可以写得更简洁一些。

```js
let obj = {
  [s](arg) { ... }
};
```

Symbol 类型还可以用于定义一组常量，保证这组常量的值都是不相等的。

```js
const log = {}

log.levels = {
  DEBUG: Symbol('debug'),
  INFO: Symbol('info'),
  WARN: Symbol('warn'),
}
console.log(log.levels.DEBUG, 'debug message')
console.log(log.levels.INFO, 'info message')
```

下面是另外一个例子。

```js
const COLOR_RED = Symbol()
const COLOR_GREEN = Symbol()

function getComplement(color) {
  switch (color) {
    case COLOR_RED:
      return COLOR_GREEN
    case COLOR_GREEN:
      return COLOR_RED
    default:
      throw new Error('Undefined color')
  }
}
```

常量使用 Symbol 值最大的好处，就是其他任何值都不可能有相同的值了，因此可以保证上面的`switch`语句会按设计的方式工作。

还有一点需要注意，Symbol 值作为属性名时，该属性还是公开属性，不是私有属性。

### 1.3 获取 Symbol 属性

Symbol 值作为属性名，遍历对象的时候，该属性不会出现在`for...in`、`for...of`循环中，也不会被`Object.keys()`、`Object.getOwnPropertyNames()`、`JSON.stringify()`返回。

但是，它也不是私有属性，有一个`Object.getOwnPropertySymbols()`方法，可以获取指定对象的所有 Symbol 属性名。该方法返回一个数组，成员是当前对象的所有用作属性名的 Symbol 值。

```js
const obj = {}
let a = Symbol('a')
let b = Symbol('b')

obj[a] = 'Hello'
obj[b] = 'World'

const objectSymbols = Object.getOwnPropertySymbols(obj)

objectSymbols
// [Symbol(a), Symbol(b)]
```

下面是另一个例子，`Object.getOwnPropertySymbols()`方法与`for...in`循环、`Object.getOwnPropertyNames`方法进行对比的例子。

```js
const obj = {}
const foo = Symbol('foo')

obj[foo] = 'bar'

for (let i in obj) {
  console.log(i) // 无输出
}

Object.getOwnPropertyNames(obj) // []
Object.getOwnPropertySymbols(obj) // [Symbol(foo)]
```

上面代码中，`for...in`循环和`Object.getOwnPropertyNames()`方法都得不到 Symbol 键名，需要用`Object.getOwnPropertySymbols()`方法。

另一个新的 API，`Reflect.ownKeys()`方法可以返回所有类型的键名，包括常规键名和 Symbol 键名。

```js
let obj = {
  [Symbol('my_key')]: 1,
  enum: 2,
  nonEnum: 3,
}

Reflect.ownKeys(obj)
//  ["enum", "nonEnum", Symbol(my_key)]
```

由于以 Symbol 值作为键名，不会被常规方法遍历得到。我们可以利用这个特性，为对象定义一些非私有的、但又希望只用于内部的方法。

```js
let size = Symbol('size')

class Collection {
  constructor() {
    this[size] = 0
  }

  add(item) {
    this[this[size]] = item
    this[size]++
  }

  static sizeOf(instance) {
    return instance[size]
  }
}

let x = new Collection()
Collection.sizeOf(x) // 0

x.add('foo')
Collection.sizeOf(x) // 1

Object.keys(x) // ['0']
Object.getOwnPropertyNames(x) // ['0']
Object.getOwnPropertySymbols(x) // [Symbol(size)]
```

上面代码中，对象`x`的`size`属性是一个 Symbol 值，所以`Object.keys(x)`、`Object.getOwnPropertyNames(x)`都无法获取它，这就造成了一种非私有的内部方法的效果。

## 2. 全局 Symbol 注册表

### **2.1 `Symbol.for()`**

有时，我们希望重新使用同一个 Symbol 值，`Symbol.for()`方法可以做到这一点。它接受一个字符串作为参数，然后搜索有没有以该参数作为名称的 Symbol 值。如果有，就返回这个 Symbol 值，否则就新建一个以该字符串为名称的 Symbol 值，并将其注册到全局。

```js
let s1 = Symbol.for('foo')
let s2 = Symbol.for('foo')

s1 === s2 // true
```

上面代码中，`s1`和`s2`都是由同样参数的`Symbol.for`方法生成的，所以实际上是同一个值。

`Symbol.for()`与`Symbol()`这两种写法都会生成新的 Symbol，区别是前者会被登记在全局环境中供搜索，后者不会。`Symbol.for()`不会每次调用都返回一个新的 Symbol 值，而是先检查给定的`key`是否已经存在，不存在才新建。比如调用`Symbol.for("cat")`30 次，每次都返回同一个 Symbol 值，而调用`Symbol("cat")`30 次会返回 30 个不同的值。

```js
Symbol.for('bar') === Symbol.for('bar')
// true

Symbol('bar') === Symbol('bar')
// false
```

上面代码中，由于`Symbol()`写法没有登记机制，所以每次调用都会返回一个不同的值。

### **2.2 `Symbol.keyFor()`**

`Symbol.keyFor()`方法返回一个已登记的 Symbol 类型值的`key`。

```js
let s1 = Symbol.for('foo')
Symbol.keyFor(s1) // "foo"

let s2 = Symbol('foo')
Symbol.keyFor(s2) // undefined
```

上面代码中，变量`s2`属于未登记的 Symbol 值，所以返回`undefined`。

注意，`Symbol.for()`为 Symbol 值登记的名字，是全局环境的，不管有没有在全局环境运行。

```js
function foo() {
  return Symbol.for('bar')
}

const x = foo()
const y = Symbol.for('bar')
console.log(x === y) // true
```

上面代码中，`Symbol.for('bar')`是函数内部运行的，但生成的 Symbol 值登记在全局环境的。所以，第二次运行`Symbol.for('bar')`可以取到这个 Symbol 值。

`Symbol.for()`的这个全局登记特性，可以用在不同的 iframe 或 service worker 中取到同一个值。

```js
iframe = document.createElement('iframe')
iframe.src = String(window.location)
document.body.appendChild(iframe)

iframe.contentWindow.Symbol.for('foo') === Symbol.for('foo')
// true
```

## 3. Symbol应用

### 3.1 消除魔术字符串

魔术字符串指的是，在代码之中多次出现、与代码形成强耦合的某一个具体的字符串或者数值。风格良好的代码，应该尽量消除魔术字符串，改由含义清晰的变量代替。

```js
function getArea(shape, options) {
  let area = 0

  switch (shape) {
    case 'Triangle': // 魔术字符串
      area = 0.5 * options.width * options.height
      break
    /* ... more code ... */
  }

  return area
}

getArea('Triangle', { width: 100, height: 100 }) // 魔术字符串
```

上面代码中，字符串`Triangle`就是一个魔术字符串，它多次出现，与代码形成“**强耦合**”，不利于将来的修改和维护。

常用的消除魔术字符串的方法，就是把它写成一个变量。

```js
const shapeType = {
  triangle: 'Triangle',
}

function getArea(shape, options) {
  let area = 0
  switch (shape) {
    case shapeType.triangle:
      area = 0.5 * options.width * options.height
      break
  }
  return area
}

getArea(shapeType.triangle, { width: 100, height: 100 })
```

上面代码中，我们把`Triangle`写成`shapeType`对象的`triangle`属性，这样就消除了强耦合。

如果仔细分析，可以发现`shapeType.triangle`等于哪个值并不重要，只要确保不会跟其他`shapeType`属性的值冲突即可。因此，这里就很适合改用 Symbol 值。

```js
const shapeType = {
  triangle: Symbol(),
}
```

上面代码中，除了将`shapeType.triangle`的值设为一个 Symbol，其他地方都不用修改。

### 3.2 模块的 Singleton 模式

Singleton 模式指的是调用一个类，任何时候返回的都是同一个实例。

对于 Node 来说，模块文件可以看成是一个类。怎么保证每次执行这个模块文件，返回的都是同一个实例呢？

很容易想到，可以把实例放到顶层对象`global`。

```js
// mod.js
function A() {
  this.foo = 'hello'
}

if (!global._foo) {
  global._foo = new A()
}

module.exports = global._foo
```

然后，加载上面的`mod.js`。

```js
const a = require('./mod.js')
console.log(a.foo)
```

上面代码中，变量`a`任何时候加载的都是`A`的同一个实例。

但是，这里有一个问题，全局变量`global._foo`是可写的，任何文件都可以修改。

```js
global._foo = { foo: 'world' }

const a = require('./mod.js')
console.log(a.foo)
```

上面的代码，会使得加载`mod.js`的脚本都失真。

为了防止这种情况出现，我们就可以使用 Symbol。

```js
// mod.js
const FOO_KEY = Symbol.for('foo')

function A() {
  this.foo = 'hello'
}

if (!global[FOO_KEY]) {
  global[FOO_KEY] = new A()
}

module.exports = global[FOO_KEY]
```

上面代码中，可以保证`global[FOO_KEY]`不会被无意间覆盖，但还是可以被改写。

```js
global[Symbol.for('foo')] = { foo: 'world' }

const a = require('./mod.js')
```

如果键名使用`Symbol`方法生成，那么外部将无法引用这个值，当然也就无法改写。

```js
// mod.js
const FOO_KEY = Symbol('foo')

// 后面代码相同 ……
```

上面代码将导致其他脚本都无法引用`FOO_KEY`。但这样也有问题：多次执行这个脚本，每次得到的`FOO_KEY`都不一样。虽然 Node 会将脚本的执行结果缓存，一般不会多次执行同一个脚本，但用户可以手动清除缓存，所以也不是绝对可靠。

## 4. 内置的 Symbol 值(元编程的核心)

ES6 暴露了 11 个内置的 Symbol 常量，允许开发者自定义对象在语言内部的行为（如迭代、转换、匹配等），这是 Symbol 最强大的功能。

### Symbol.hasInstance

对象的`Symbol.hasInstance`属性，指向一个内部方法。当其他对象使用`instanceof`运算符，判断是否为该对象的实例时，会调用这个方法。比如，`foo instanceof Foo`在语言内部，实际调用的是`Foo[Symbol.hasInstance](foo)`。

```js
class MyClass {
  [Symbol.hasInstance](foo) {
    return foo instanceof Array
  }
}

;[1, 2, 3] instanceof new MyClass() // true
```

上面代码中，`MyClass`是一个类，`new MyClass()`返回一个实例，该实例的`Symbol.hasInstance`方法会在进行`instanceof`运算时自动调用，判断左侧的运算子是否为`Array`的实例。

下面是另一个例子。

```js
class Even {
  static [Symbol.hasInstance](obj) {
    return Number(obj) % 2 === 0
  }
}

// 等同于
const Even = {
  [Symbol.hasInstance](obj) {
    return Number(obj) % 2 === 0
  },
}

1 instanceof Even // false
2 instanceof Even // true
12345 instanceof Even // false
```

### Symbol.isConcatSpreadable

对象的`Symbol.isConcatSpreadable`属性等于一个布尔值，表示该对象用于`Array.prototype.concat()`时，是否可以展开。

```js
let arr1 = ['c', 'd']
;['a', 'b'].concat(arr1, 'e') // ['a', 'b', 'c', 'd', 'e']
arr1[Symbol.isConcatSpreadable] // undefined

let arr2 = ['c', 'd']
arr2[Symbol.isConcatSpreadable] = false
;['a', 'b'].concat(arr2, 'e') // ['a', 'b', ['c','d'], 'e']
```

上面代码说明，数组的默认行为是可以展开，`Symbol.isConcatSpreadable`默认为`undefined`；该属性等于`true`时，也有展开的效果。

类似数组的对象正好相反，默认不展开。它的`Symbol.isConcatSpreadable`属性设为`true`，才可以展开。

```js
let obj = { length: 2, 0: 'c', 1: 'd' }
;['a', 'b'].concat(obj, 'e') // ['a', 'b', obj, 'e']

obj[Symbol.isConcatSpreadable] = true
;['a', 'b'].concat(obj, 'e') // ['a', 'b', 'c', 'd', 'e']
```

`Symbol.isConcatSpreadable`属性也可以定义在类里面。

```js
class A1 extends Array {
  constructor(args) {
    super(args)
    this[Symbol.isConcatSpreadable] = true
  }
}
class A2 extends Array {
  constructor(args) {
    super(args)
  }
  get [Symbol.isConcatSpreadable]() {
    return false
  }
}
let a1 = new A1()
a1[0] = 3
a1[1] = 4
let a2 = new A2()
a2[0] = 5
a2[1] = 6
;[1, 2].concat(a1).concat(a2)
// [1, 2, 3, 4, [5, 6]]
```

注意，`A1`把`Symbol.isConcatSpreadable`定义在实例上，`A2`定义在类本身，两者效果相同。

### Symbol.species

对象的`Symbol.species`属性，指向一个构造函数。创建衍生对象时，会使用该属性。

```js
class MyArray extends Array {}

const a = new MyArray(1, 2, 3)
const b = a.map(x => x)
const c = a.filter(x => x > 1)

b instanceof MyArray // true
c instanceof MyArray // true
```

上面代码中，子类`MyArray`继承了父类`Array`，`a`是`MyArray`的实例，`b`和`c`是`a`的衍生对象。你可能会认为`b`、`c`由数组方法生成，应该是`Array`的实例，但实际上它们也是`MyArray`的实例。

`Symbol.species`属性就是为了解决这个问题而提供的。现在，我们可以为`MyArray`设置`Symbol.species`属性。

```js
class MyArray extends Array {
  static get [Symbol.species]() {
    return Array
  }
}
```

上面代码中，定义了`Symbol.species`属性后，创建衍生对象时会用该属性返回的函数作为构造函数，这也说明定义`Symbol.species`要采用`get`取值器。默认的`Symbol.species`属性等同于下面的写法。

```js
static get [Symbol.species]() {
  return this;
}
```

现在，再来看前面的例子。

```js
class MyArray extends Array {
  static get [Symbol.species]() {
    return Array
  }
}

const a = new MyArray()
const b = a.map(x => x)

b instanceof MyArray // false
b instanceof Array // true
```

再看一个例子。

```js
class T1 extends Promise {}

class T2 extends Promise {
  static get [Symbol.species]() {
    return Promise
  }
}

new T1(r => r()).then(v => v) instanceof T1 // true
new T2(r => r()).then(v => v) instanceof T2 // false
```

上面代码中，`T2`定义了`Symbol.species`属性而`T1`没有，导致创建衍生对象时（`then`方法）`T1`调用自身的构造方法，而`T2`调用`Promise`的构造方法。

总之，`Symbol.species`的作用在于：实例对象在运行过程中需要再次调用自身的构造函数时，会调用该属性指定的构造函数。它主要的用途是，有些类库在基类的基础上修改，子类使用继承的方法时，作者可能希望返回基类的实例，而不是子类的实例。

### Symbol.match

对象的`Symbol.match`属性，指向一个函数。当执行`str.match(myObject)`时，如果该属性存在，会调用它，返回该方法的返回值。

```js
String.prototype.match(regexp)
// 等同于
regexp[Symbol.match](this)

class MyMatcher {
  [Symbol.match](string) {
    return 'hello world'.indexOf(string)
  }
}

'e'.match(new MyMatcher()) // 1
```

### Symbol.replace

对象的`Symbol.replace`属性，指向一个方法，当该对象被`String.prototype.replace`方法调用时，会返回该方法的返回值。

```js
String.prototype.replace(searchValue, replaceValue)
// 等同于
searchValue[Symbol.replace](this, replaceValue)
```

下面是一个例子。

```js
const x = {}
x[Symbol.replace] = (...s) => console.log(s)

'Hello'.replace(x, 'World') // ["Hello", "World"]
```

`Symbol.replace`方法会收到两个参数：第一个是`replace`方法正在作用的对象（上例是`Hello`），第二个是替换后的值（上例是`World`）。

### Symbol.search

对象的`Symbol.search`属性，指向一个方法，当该对象被`String.prototype.search`方法调用时，会返回该方法的返回值。

```js
String.prototype.search(regexp)
// 等同于
regexp[Symbol.search](this)

class MySearch {
  constructor(value) {
    this.value = value
  }
  [Symbol.search](string) {
    return string.indexOf(this.value)
  }
}
'foobar'.search(new MySearch('foo')) // 0
```

### Symbol.split

对象的`Symbol.split`属性，指向一个方法，当该对象被`String.prototype.split`方法调用时，会返回该方法的返回值。

```js
String.prototype.split(separator, limit)
// 等同于
separator[Symbol.split](this, limit)
```

下面是一个例子。

```js
class MySplitter {
  constructor(value) {
    this.value = value
  }
  [Symbol.split](string) {
    let index = string.indexOf(this.value)
    if (index === -1) {
      return string
    }
    return [string.substr(0, index), string.substr(index + this.value.length)]
  }
}

'foobar'.split(new MySplitter('foo'))
// ['', 'bar']

'foobar'.split(new MySplitter('bar'))
// ['foo', '']

'foobar'.split(new MySplitter('baz'))
// 'foobar'
```

上面代码使用`Symbol.split`方法重新定义了字符串对象`split`方法的行为。

### Symbol.iterator

对象的`Symbol.iterator`属性，指向该对象的默认遍历器方法。

```js
const myIterable = {}
myIterable[Symbol.iterator] = function* () {
  yield 1
  yield 2
  yield 3
}
;[...myIterable] // [1, 2, 3]
```

对象进行`for...of`循环时，会调用`Symbol.iterator`方法，返回该对象的默认遍历器，详细介绍参见《[Iterator 和 for...of 循环](/js/advanced/async/iterator)》一章。

```js
class Collection {
  *[Symbol.iterator]() {
    let i = 0
    while (this[i] !== undefined) {
      yield this[i]
      ++i
    }
  }
}

let myCollection = new Collection()
myCollection[0] = 1
myCollection[1] = 2

for (let value of myCollection) {
  console.log(value)
}
// 1
// 2
```

### Symbol.toPrimitive

对象的`Symbol.toPrimitive`属性，指向一个方法。该对象被转为原始类型的值时，会调用这个方法，返回该对象对应的原始类型值。

`Symbol.toPrimitive`被调用时，会接受一个字符串参数，表示当前运算的模式，一共有三种模式。

- Number：该场合需要转成数值
- String：该场合需要转成字符串
- Default：该场合可以转成数值，也可以转成字符串

```js
let obj = {
  [Symbol.toPrimitive](hint) {
    switch (hint) {
      case 'number':
        return 123
      case 'string':
        return 'str'
      case 'default':
        return 'default'
      default:
        throw new Error()
    }
  },
}

2 * obj // 246
3 + obj // '3default'
obj == 'default' // true
String(obj) // 'str'
```

### Symbol.toStringTag

对象的`Symbol.toStringTag`属性用来设定一个字符串（设为其他类型的值无效，但不报错）。在目标对象上面调用`Object.prototype.toString()`方法时，如果该属性存在，它设定的字符串会出现在`toString()`方法返回的字符串之中，表示对象的类型。也就是说，这个属性可以定制`[object Object]`或`[object Array]`中`object`后面的那个大写字符串。

```js
// 例一
;({ [Symbol.toStringTag]: 'Foo' }).toString()
// "[object Foo]"

// 例二
class Collection {
  get [Symbol.toStringTag]() {
    return 'xxx'
  }
}
let x = new Collection()
Object.prototype.toString.call(x) // "[object xxx]"
```

ES6 新增内置对象的`Symbol.toStringTag`属性值如下。

[width(36,64)]

| 内置对象 / 原型               | `Symbol.toStringTag` 值 |
| :---------------------------- | :---------------------- |
| `JSON`                        | `'JSON'`                |
| `Math`                        | `'Math'`                |
| `Module`                      | `'Module'`              |
| `ArrayBuffer.prototype`       | `'ArrayBuffer'`         |
| `DataView.prototype`          | `'DataView'`            |
| `Map.prototype`               | `'Map'`                 |
| `Promise.prototype`           | `'Promise'`             |
| `Set.prototype`               | `'Set'`                 |
| `%TypedArray%.prototype`      | `'Uint8Array'`等        |
| `WeakMap.prototype`           | `'WeakMap'`             |
| `WeakSet.prototype`           | `'WeakSet'`             |
| `%MapIteratorPrototype%`      | `'Map Iterator'`        |
| `%SetIteratorPrototype%`      | `'Set Iterator'`        |
| `%StringIteratorPrototype%`   | `'String Iterator'`     |
| `Symbol.prototype`            | `'Symbol'`              |
| `Generator.prototype`         | `'Generator'`           |
| `GeneratorFunction.prototype` | `'GeneratorFunction'`   |

### Symbol.unscopables

对象的`Symbol.unscopables`属性，指向一个对象。该对象指定了使用`with`关键字时，哪些属性会被`with`环境排除。

```js
Array.prototype[Symbol.unscopables]
// {
//   copyWithin: true,
//   entries: true,
//   fill: true,
//   find: true,
//   findIndex: true,
//   includes: true,
//   keys: true
// }

Object.keys(Array.prototype[Symbol.unscopables])
// ['copyWithin', 'entries', 'fill', 'find', 'findIndex', 'includes', 'keys']
```

上面代码说明，数组有 7 个属性，会被`with`命令排除。

```js
// 没有 unscopables 时
class MyClass {
  foo() {
    return 1
  }
}

var foo = function () {
  return 2
}

with (MyClass.prototype) {
  foo() // 1
}

// 有 unscopables 时
class MyClass {
  foo() {
    return 1
  }
  get [Symbol.unscopables]() {
    return { foo: true }
  }
}

var foo = function () {
  return 2
}

with (MyClass.prototype) {
  foo() // 2
}
```

## **5. Symbol内置常量总结**

下表汇总了 11 个 ES6 内置 Symbol 常量，另含 ES2018 新增的 `Symbol.asyncIterator`。

### **5.1 迭代与展开**

[width(17,30,22,31)]

| Symbol                     | 描述                                               | 触发场景                                       | 示例用途                                                              |
| :------------------------- | :------------------------------------------------- | :--------------------------------------------- | :-------------------------------------------------------------------- |
| **`Symbol.iterator`**      | 指向一个方法，该方法返回对象的**默认迭代器**。     | `for...of`, `...` (扩展运算符), `Array.from()` | 自定义对象如何被遍历。例如让一个普通对象 `obj` 可以像数组一样被遍历。 |
| **`Symbol.asyncIterator`** | 指向一个方法，该方法返回对象的**默认异步迭代器**。 | `for await...of`                               | 处理异步数据流（如 Node.js 的 Readable Stream）。                     |

### **5.2 类型检测与转换**

[width(13,24,21,42)]

| Symbol                   | 描述                                                 | 触发场景                                | 示例用途                                                                                                   |
| :----------------------- | :--------------------------------------------------- | :-------------------------------------- | :--------------------------------------------------------------------------------------------------------- |
| **`Symbol.hasInstance`** | 指向一个方法，用于判断某对象是否为该构造函数的实例。 | `obj instanceof Constructor`            | 自定义 `instanceof` 的逻辑。例如：`MyClass[Symbol.hasInstance](x)` 可以检查 `x` 是否符合某些鸭子类型特征。 |
| **`Symbol.toPrimitive`** | 指向一个方法，将对象转换为**原始值**。               | `+obj`, `${obj}`, `obj == 1` (类型转换) | 替代 `toString` 和 `valueOf`，更精细地控制对象在转为 `number`、`string` 或 `default` 时的表现。            |
| **`Symbol.toStringTag`** | 指向一个字符串值，用于创建对象的默认字符串描述。     | `Object.prototype.toString.call(obj)`   | 自定义对象的类型标签。例如：`[object MyCustomType]`。                                                      |

### **5.3 正则表达式操作**

这些 Symbol 允许任何对象模拟正则表达式的行为。

[width(22,22,26,30)]

| Symbol               | 描述                             | 触发场景                         | 示例用途                                  |
| :------------------- | :------------------------------- | :------------------------------- | :---------------------------------------- |
| **`Symbol.match`**   | 指向一个方法，执行匹配操作。     | `str.match(obj)`                 | 让自定义对象支持字符串的 `match` 方法。   |
| **`Symbol.replace`** | 指向一个方法，执行替换操作。     | `str.replace(obj, replaceValue)` | 让自定义对象支持字符串的 `replace` 方法。 |
| **`Symbol.search`**  | 指向一个方法，返回匹配项的索引。 | `str.search(obj)`                | 让自定义对象支持字符串的 `search` 方法。  |
| **`Symbol.split`**   | 指向一个方法，执行分割操作。     | `str.split(obj)`                 | 让自定义对象支持字符串的 `split` 方法。   |

### **5.4 其他行为控制**

[width(16,24,22,38)]

| Symbol                          | 描述                                                 | 触发场景                                         | 示例用途                                                                                              |
| :------------------------------ | :--------------------------------------------------- | :----------------------------------------------- | :---------------------------------------------------------------------------------------------------- |
| **`Symbol.species`**            | 指向一个构造函数，用于创建**派生对象**。             | 数组方法 `map`, `filter`, `slice` 等返回新实例时 | 控制数组或 Promise 的子类在链式调用时，返回父类实例而不是子类实例。                                   |
| **`Symbol.isConcatSpreadable`** | 一个布尔值属性。                                     | `[].concat(obj)`                                 | 控制数组或类数组对象在 `concat` 操作中是否被**展开**（扁平化）。默认数组为 `true`，类数组为 `false`。 |
| **`Symbol.unscopables`**        | 指向一个对象，该对象指定 `with` 环境中被排除的属性。 | `with` 语句                                      | 控制 `with` 环境的作用域，例如数组默认排除了 `copyWithin`、`entries` 等 7 个方法。                    |

## **6. 常见问题与最佳实践 (FAQ)**

### 6.1 Symbol 是私有属性吗？

- **不是真正的私有**。虽然它们不会出现在常规遍历中，但通过 `Object.getOwnPropertySymbols()` 可以轻易获取。它们主要用于防止**命名冲突**，而不是安全保护。

### 6.2 为什么 `JSON.stringify` 会忽略 Symbol？

- 这是规范设计的。JSON 是一种数据交换格式，而 Symbol 是语言内部的标识符，通常没有对应的字符串表示，也不适合跨语言传输。

### 6.3 什么时候应该使用 Symbol？

- 当你需要给对象添加属性，但又不想与现有属性名冲突（特别是对于第三方库的对象）。
- 当你需要自定义对象的迭代行为 (`Symbol.iterator`)。
- 当你需要定义常量枚举值，且只关心值的唯一性，不关心具体值时。
