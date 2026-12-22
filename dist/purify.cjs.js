(function (global, factory) {
  typeof exports === 'object' && typeof module !== 'undefined'
    ? (module.exports = factory())
    : typeof define === 'function' && define.amd
      ? define(factory)
      : ((global = typeof globalThis !== 'undefined' ? globalThis : global || self),
        (global.DOMPurify = factory()));
})(this, function () {
  'use strict';

  const VERSION = 'bundled-local';

  // ==================== utils.js ====================
  const {
    entries,
    keys: objectKeys,
    setPrototypeOf,
    getPrototypeOf,
    getOwnPropertyDescriptor,
  } = Object;

  const { freeze, seal, create } = Object;
  const { apply, construct } = Reflect;

  const NODE_TYPE = {
    element: 1,
    text: 3,
    processingInstruction: 7,
    comment: 8,
    document: 9,
    documentFragment: 11,
  };

  function unapply(func) {
    return function (thisArg, ...args) {
      return apply(func, thisArg, args);
    };
  }

  function unconstruct(Func) {
    return function (...args) {
      return construct(Func, args);
    };
  }

  const arrayForEach = unapply(Array.prototype.forEach);
  const arrayLastIndexOf = unapply(Array.prototype.lastIndexOf);
  const arrayPop = unapply(Array.prototype.pop);
  const arrayPush = unapply(Array.prototype.push);
  const arraySlice = unapply(Array.prototype.slice);
  const arraySplice = unapply(Array.prototype.splice);
  const arrayIsArray = Array.isArray;

  const setCreate = unconstruct(Set);
  const setAdd = unapply(Set.prototype.add);
  const setHas = unapply(Set.prototype.has);
  const setDelete = unapply(Set.prototype.delete);

  const mapCreate = unconstruct(Map);
  const mapGet = unapply(Map.prototype.get);
  const mapSet = unapply(Map.prototype.set);

  const stringToLowerCase = unapply(String.prototype.toLowerCase);
  const stringToString = unapply(String.prototype.toString);
  const stringMatch = unapply(String.prototype.match);
  const stringReplace = unapply(String.prototype.replace);
  const stringIndexOf = unapply(String.prototype.indexOf);
  const stringTrim = unapply(String.prototype.trim);

  const numberToString = unapply(Number.prototype.toString);
  const booleanToString = unapply(Boolean.prototype.toString);
  const bigintToString =
    typeof BigInt === 'undefined' ? null : unapply(BigInt.prototype.toString);
  const symbolToString =
    typeof Symbol === 'undefined' ? null : unapply(Symbol.prototype.toString);

  const objectHasOwnProperty = unapply(Object.prototype.hasOwnProperty);
  const objectToString = unapply(Object.prototype.toString);

  const regExpTestRaw = RegExp.prototype.test;
  const regExpTest = function (regExp, value) {
    if (regExp instanceof RegExp) {
      regExp.lastIndex = 0;
    }
    return apply(regExpTestRaw, regExp, [value]);
  };

  const typeErrorCreate = unconstruct(TypeError);

  function addToSet(set, array, transformCaseFunc = stringToLowerCase) {
    setPrototypeOf(set, null);
    if (!arrayIsArray(array)) {
      return set;
    }
    let l = array.length;
    while (l--) {
      const element = array[l];
      set[typeof element === 'string' ? transformCaseFunc(element) : element] = true;
    }
    return set;
  }

  function cleanArray(array) {
    const copy = [];
    for (let index = 0; index < array.length; index++) {
      copy[index] = objectHasOwnProperty(array, index) ? array[index] : null;
    }
    return copy;
  }

  function clone(object) {
    const newObject = create(null);
    for (const [property, value] of entries(object)) {
      if (arrayIsArray(value)) {
        newObject[property] = cleanArray(value);
      } else if (value && typeof value === 'object' && value.constructor === Object) {
        newObject[property] = clone(value);
      } else {
        newObject[property] = value;
      }
    }
    return newObject;
  }

  function cloneSet(set) {
    const newSet = create(null);
    const keys = objectKeys(set);
    let l = keys.length;
    while (l--) {
      newSet[keys[l]] = set[keys[l]];
    }
    return newSet;
  }

  function lookupGetter(object, prop) {
    while (object !== null) {
      const desc = getOwnPropertyDescriptor(object, prop);
      if (desc) {
        if (desc.get) return unapply(desc.get);
        if (typeof desc.value === 'function') return unapply(desc.value);
      }
      object = getPrototypeOf(object);
    }
    return function fallbackValue() {
      return null;
    };
  }

  function lookupAccessor(object, prop) {
    while (object !== null) {
      const desc = getOwnPropertyDescriptor(object, prop);
      if (desc) {
        return desc.get ? unapply(desc.get) : null;
      }
      object = getPrototypeOf(object);
    }
    return null;
  }

  function stringifyValue(value) {
    switch (typeof value) {
      case 'string':
        return value;
      case 'number':
        return numberToString(value);
      case 'boolean':
        return booleanToString(value);
      case 'bigint':
        return bigintToString ? bigintToString(value) : '0';
      case 'symbol':
        return symbolToString ? symbolToString(value) : 'Symbol()';
      case 'undefined':
        return objectToString(value);
      case 'function':
      case 'object': {
        if (value === null) return objectToString(value);
        const valueToString = lookupGetter(value, 'toString');
        if (typeof valueToString === 'function') {
          const stringified = valueToString(value);
          return typeof stringified === 'string'
            ? stringified
            : objectToString(stringified);
        }
        return objectToString(value);
      }
      default:
        return objectToString(value);
    }
  }

  function isRegex(value) {
    if (!value) return false;
    try {
      regExpTest(value, '');
      return true;
    } catch {
      return false;
    }
  }

  // ==================== tags.js ====================
  const TAGS = {
    html: freeze([
      'a', 'abbr', 'acronym', 'address', 'area', 'article', 'aside', 'audio', 'b', 'bdi',
      'bdo', 'big', 'blink', 'blockquote', 'body', 'br', 'button', 'canvas', 'caption',
      'center', 'cite', 'code', 'col', 'colgroup', 'content', 'data', 'datalist', 'dd',
      'decorator', 'del', 'details', 'dfn', 'dialog', 'dir', 'div', 'dl', 'dt', 'element',
      'em', 'fieldset', 'figcaption', 'figure', 'font', 'footer', 'form', 'h1', 'h2', 'h3',
      'h4', 'h5', 'h6', 'head', 'header', 'hgroup', 'hr', 'html', 'i', 'img', 'input', 'ins',
      'kbd', 'label', 'legend', 'li', 'main', 'map', 'mark', 'marquee', 'menu', 'menuitem',
      'meter', 'nav', 'nobr', 'ol', 'optgroup', 'option', 'output', 'p', 'picture', 'pre',
      'progress', 'q', 'rp', 'rt', 'ruby', 's', 'samp', 'search', 'section', 'select',
      'shadow', 'slot', 'small', 'source', 'spacer', 'span', 'strike', 'strong', 'style',
      'sub', 'summary', 'sup', 'table', 'tbody', 'td', 'template', 'textarea', 'tfoot',
      'th', 'thead', 'time', 'tr', 'track', 'tt', 'u', 'ul', 'var', 'video', 'wbr',
    ]),
    svg: freeze([
      'svg', 'a', 'altglyph', 'altglyphdef', 'altglyphitem', 'animatecolor', 'animatemotion',
      'animatetransform', 'circle', 'clippath', 'defs', 'desc', 'ellipse', 'filter', 'font',
      'g', 'glyph', 'glyphref', 'hkern', 'image', 'line', 'lineargradient', 'marker', 'mask',
      'metadata', 'mpath', 'path', 'pattern', 'polygon', 'polyline', 'radialgradient', 'rect',
      'stop', 'style', 'switch', 'symbol', 'text', 'textpath', 'title', 'tref', 'tspan',
      'view', 'vkern',
    ]),
    svgFilters: freeze([
      'feBlend', 'feColorMatrix', 'feComponentTransfer', 'feComposite', 'feConvolveMatrix',
      'feDiffuseLighting', 'feDisplacementMap', 'feDistantLight', 'feDropShadow', 'feFlood',
      'feFuncA', 'feFuncB', 'feFuncG', 'feFuncR', 'feGaussianBlur', 'feImage', 'feMerge',
      'feMergeNode', 'feMorphology', 'feOffset', 'fePointLight', 'feSpecularLighting',
      'feSpotLight', 'feTile', 'feTurbulence',
    ]),
    svgDisallowed: freeze([
      'animate', 'color-profile', 'cursor', 'discard', 'font-face', 'font-face-format',
      'font-face-name', 'font-face-src', 'font-face-uri', 'foreignobject', 'hatch',
      'hatchpath', 'mesh', 'meshgradient', 'meshpatch', 'meshrow', 'missing-glyph', 'script',
      'set', 'solidcolor', 'unknown', 'use',
    ]),
    mathMl: freeze([
      'math', 'menclose', 'merror', 'mfenced', 'mfrac', 'mglyph', 'mi', 'mlabeledtr',
      'mmultiscripts', 'mn', 'mo', 'mover', 'mpadded', 'mphantom', 'mroot', 'mrow', 'ms',
      'mspace', 'msqrt', 'mstyle', 'msub', 'msup', 'msubsup', 'mtable', 'mtd', 'mtext',
      'mtr', 'munder', 'munderover', 'mprescripts',
    ]),
    mathMlDisallowed: freeze([
      'maction', 'maligngroup', 'malignmark', 'mlongdiv', 'mscarries', 'mscarry', 'msgroup',
      'mstack', 'msline', 'msrow', 'semantics', 'annotation', 'annotation-xml', 'none',
    ]),
    text: freeze(['#text']),
  };

  // ==================== attrs.js ====================
  const ATTRS = {
    html: freeze([
      'accept', 'action', 'align', 'alt', 'autocapitalize', 'autocomplete',
      'autopictureinpicture', 'autoplay', 'background', 'bgcolor', 'border', 'capture',
      'cellpadding', 'cellspacing', 'checked', 'cite', 'class', 'clear', 'color', 'cols',
      'colspan', 'command', 'commandfor', 'controls', 'controlslist', 'coords', 'crossorigin',
      'datetime', 'decoding', 'default', 'dir', 'disabled', 'disablepictureinpicture',
      'disableremoteplayback', 'download', 'draggable', 'enctype', 'enterkeyhint',
      'exportparts', 'face', 'for', 'headers', 'height', 'hidden', 'high', 'href', 'hreflang',
      'id', 'inert', 'inputmode', 'integrity', 'ismap', 'kind', 'label', 'lang', 'list',
      'loading', 'loop', 'low', 'max', 'maxlength', 'media', 'method', 'min', 'minlength',
      'multiple', 'muted', 'name', 'nonce', 'noshade', 'novalidate', 'nowrap', 'open',
      'optimum', 'part', 'pattern', 'placeholder', 'playsinline', 'popover', 'popovertarget',
      'popovertargetaction', 'poster', 'preload', 'pubdate', 'radiogroup', 'readonly', 'rel',
      'required', 'rev', 'reversed', 'role', 'rows', 'rowspan', 'spellcheck', 'scope',
      'selected', 'shape', 'size', 'sizes', 'slot', 'span', 'srclang', 'start', 'src',
      'srcset', 'step', 'style', 'summary', 'tabindex', 'title', 'translate', 'type', 'usemap',
      'valign', 'value', 'width', 'wrap', 'xmlns',
    ]),
    svg: freeze([
      'accent-height', 'accumulate', 'additive', 'alignment-baseline', 'amplitude', 'ascent',
      'attributename', 'attributetype', 'azimuth', 'basefrequency', 'baseline-shift', 'begin',
      'bias', 'by', 'class', 'clip', 'clippathunits', 'clip-path', 'clip-rule', 'color',
      'color-interpolation', 'color-interpolation-filters', 'color-profile', 'color-rendering',
      'cx', 'cy', 'd', 'dx', 'dy', 'diffuseconstant', 'direction', 'display', 'divisor',
      'dominant-baseline', 'dur', 'edgemode', 'elevation', 'end', 'exponent', 'fill',
      'fill-opacity', 'fill-rule', 'filter', 'filterunits', 'flood-color', 'flood-opacity',
      'font-family', 'font-size', 'font-size-adjust', 'font-stretch', 'font-style',
      'font-variant', 'font-weight', 'fx', 'fy', 'g1', 'g2', 'glyph-name', 'glyphref',
      'gradientunits', 'gradienttransform', 'height', 'href', 'id', 'image-rendering', 'in',
      'in2', 'intercept', 'k', 'k1', 'k2', 'k3', 'k4', 'kerning', 'keypoints', 'keysplines',
      'keytimes', 'lang', 'lengthadjust', 'letter-spacing', 'kernelmatrix', 'kernelunitlength',
      'lighting-color', 'local', 'marker-end', 'marker-mid', 'marker-start', 'markerheight',
      'markerunits', 'markerwidth', 'maskcontentunits', 'maskunits', 'max', 'mask',
      'mask-type', 'media', 'method', 'mode', 'min', 'name', 'numoctaves', 'offset',
      'operator', 'opacity', 'order', 'orient', 'orientation', 'origin', 'overflow',
      'paint-order', 'path', 'pathlength', 'patterncontentunits', 'patterntransform',
      'patternunits', 'pointer-events', 'points', 'preservealpha', 'preserveaspectratio',
      'primitiveunits', 'r', 'rx', 'ry', 'radius', 'refx', 'refy', 'repeatcount', 'repeatdur',
      'restart', 'result', 'rotate', 'scale', 'seed', 'shape-rendering', 'slope',
      'specularconstant', 'specularexponent', 'spreadmethod', 'startoffset', 'stddeviation',
      'stitchtiles', 'stop-color', 'stop-opacity', 'stroke-dasharray', 'stroke-dashoffset',
      'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-opacity', 'stroke',
      'stroke-width', 'style', 'surfacescale', 'systemlanguage', 'tabindex', 'tablevalues',
      'targetx', 'targety', 'transform', 'transform-origin', 'text-anchor', 'text-decoration',
      'text-orientation', 'text-rendering', 'textlength', 'type', 'u1', 'u2', 'unicode',
      'values', 'vector-effect', 'viewbox', 'visibility', 'version', 'vert-adv-y',
      'vert-origin-x', 'vert-origin-y', 'width', 'word-spacing', 'wrap', 'writing-mode',
      'xchannelselector', 'ychannelselector', 'x', 'x1', 'x2', 'xmlns', 'y', 'y1', 'y2', 'z',
      'zoomandpan',
    ]),
    mathMl: freeze([
      'accent', 'accentunder', 'align', 'bevelled', 'close', 'columnalign', 'columnlines',
      'columnspacing', 'columnspan', 'denomalign', 'depth', 'dir', 'display', 'displaystyle',
      'encoding', 'fence', 'frame', 'height', 'href', 'id', 'largeop', 'length',
      'linethickness', 'lquote', 'lspace', 'mathbackground', 'mathcolor', 'mathsize',
      'mathvariant', 'maxsize', 'minsize', 'movablelimits', 'notation', 'numalign', 'open',
      'rowalign', 'rowlines', 'rowspacing', 'rowspan', 'rspace', 'rquote', 'scriptlevel',
      'scriptminsize', 'scriptsizemultiplier', 'selection', 'separator', 'separators',
      'stretchy', 'subscriptshift', 'supscriptshift', 'symmetric', 'voffset', 'width', 'xmlns',
    ]),
    xml: freeze([
      'xlink:href', 'xml:id', 'xlink:title', 'xml:space', 'xmlns:xlink',
    ]),
  };

  // ==================== regexp.js ====================
  const EXPRESSIONS = {
    MUSTACHE_EXPR: seal(/{{[\w\W]*|^[\w\W]*}}/g),
    ERB_EXPR: seal(/<%[\w\W]*|^[\w\W]*%>/g),
    TMPLIT_EXPR: seal(/\${[\w\W]*/g),
    TMPL_MARKER: seal(/{{|}}|\${|<%|%>/),
    TMPL_MARKER_TRAILING: seal(/[{}%$<]+$/g),
    NON_WHITESPACE: seal(/[^\t\n\f\r ]/),
    NUL: seal(/\u0000/g),
    DATA_ATTR: seal(/^data-[\-\w.\u00B7-\uFFFF]+$/),
    ARIA_ATTR: seal(/^aria-[\-\w]+$/),
    IS_ALLOWED_URI: seal(
      /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|matrix):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i
    ),
    IS_SCRIPT_OR_DATA: seal(/^(?:\w+script|data):/i),
    ATTR_WHITESPACE: seal(
      /[\u0000-\u0020\u00A0\u1680\u180E\u2000-\u2029\u205F\u3000]/g
    ),
    DOCTYPE_NAME: seal(/^html$/i),
    CUSTOM_ELEMENT: seal(/^[a-z][.\w]*(-[.\w]+)+$/i),
    ELEMENT_MARKUP_PROBE: seal(/<[/\w!]/g),
    COMMENT_MARKUP_PROBE: seal(/<[/\w]/g),
    COMMENT_UNSAFE: seal(/<[/\w]|^-?>|--!?>|<!-$/g),
    FALLBACK_TAG_CLOSE: seal(/<\/no(script|embed|frames)/i),
    SELF_CLOSING_TAG: seal(/\/>/i),
    ATTR_VALUE_BREAKOUT: seal(
      /((--!?|])>)|<\/(style|script|title|xmp|textarea|noscript|iframe|noembed|noframes)/i
    ),
    LEADING_WHITESPACE: seal(/^[\r\n\t ]+/),
  };

  // ==================== in-place.js ====================
  function createInPlaceSanitizer(env) {
    const {
      getAttributes,
      getChildNodes,
      getParentNode,
      getShadowRoot,
      removeChild,
      MutationObserver,
      readNodeType,
      readNodeName,
      isDocumentFragment,
      stripAttributeNode,
      isPatchLinkageAttribute,
      transformCase,
      isAllowedAttribute,
      isSafeForXml,
      getRemoved,
      createNodeIterator,
      sanitizeNode,
      runShadowNodeHooks,
    } = env;

    let visitedNodes = null;
    let returnCounts = null;

    const saveTracking = () => ({ visitedNodes, returnCounts });
    const startTracking = () => {
      visitedNodes = setCreate();
      returnCounts = mapCreate();
    };
    const restoreTracking = (saved) => {
      visitedNodes = saved.visitedNodes;
      returnCounts = saved.returnCounts;
    };

    const walkTree = (root, visit, intoShadow = false) => {
      const stack = [root];
      while (stack.length > 0) {
        const node = stack.pop();
        if (visit(node) === false) continue;
        if (intoShadow && readNodeType(node) === NODE_TYPE.element) {
          const shadowRoot = getShadowRoot(node);
          if (isDocumentFragment(shadowRoot)) stack.push(shadowRoot);
        }
        const childNodes = getChildNodes(node);
        if (childNodes) {
          for (let i = childNodes.length - 1; i >= 0; --i) {
            stack.push(childNodes[i]);
          }
        }
      }
    };

    const stripAttributes = (element, keepAllowed) => {
      const attributes = getAttributes(element);
      if (!attributes) return;
      for (let i = attributes.length - 1; i >= 0; --i) {
        const attribute = attributes[i];
        const name = attribute && attribute.name;
        if (typeof name === 'string' && !(keepAllowed && isAllowedAttribute(name))) {
          stripAttributeNode(element, attribute, name);
        }
      }
    };

    const neutralizeSubtree = (root) => {
      walkTree(root, (node) => {
        if (readNodeType(node) === NODE_TYPE.element) {
          stripAttributes(node, true);
        }
      });
    };

    const neutralizeRoot = (root) => {
      neutralizeSubtree(root);
      const childNodes = getChildNodes(root);
      if (childNodes) {
        arrayForEach(arraySlice(childNodes), (child) => {
          try {
            removeChild(root, child);
          } catch (_) {}
        });
      }
      if (readNodeType(root) === NODE_TYPE.element) {
        stripAttributes(root, false);
      }
    };

    const collectLiveNodes = (root) => {
      const nodes = [];
      walkTree(root, (node) => nodes.push(node), true);
      return nodes;
    };

    const observeMirrorTargets = (before) => {
      let observer = null;
      if (!MutationObserver) return observer;
      arrayForEach(before, (node) => {
        if (
          readNodeType(node) === NODE_TYPE.element &&
          transformCase(readNodeName(node)) === 'selectedcontent'
        ) {
          observer = observer || new MutationObserver(() => undefined);
          observer.observe(node, { childList: true });
        }
      });
      return observer;
    };

    const neutralizeMirrorCopies = (observer) => {
      arrayForEach(observer.takeRecords(), (record) => {
        arrayForEach(record.addedNodes, neutralizeSubtree);
        arrayForEach(record.removedNodes, neutralizeSubtree);
      });
      observer.disconnect();
    };

    const neutralizeEscapedElements = (root, before) => {
      const reachable = setCreate();
      arrayForEach(collectLiveNodes(root), (node) => {
        if (readNodeType(node) === NODE_TYPE.element) setAdd(reachable, node);
      });
      arrayForEach(before, (node) => {
        if (readNodeType(node) === NODE_TYPE.element && !setHas(reachable, node)) {
          stripAttributes(node, true);
        }
      });
    };

    const neutralizeDiscarded = (root, before) => {
      let rootRemoved = false;
      arrayForEach(getRemoved(), (entry) => {
        if (entry.element) {
          rootRemoved = rootRemoved || entry.element === root;
          neutralizeSubtree(entry.element);
        }
      });
      neutralizeEscapedElements(root, before);
      return rootRemoved;
    };

    const failClosed = (root, before) => {
      neutralizeRoot(root);
      neutralizeDiscarded(root, before);
    };

    const MAX_UNVISITED_ROUNDS = 8;
    const TREE_KEPT_CHANGING =
      'the tree kept changing during in-place sanitization; refusing to return it';

    const markVisited = (node) => {
      if (!visitedNodes) return;
      setAdd(visitedNodes, node);
      const returns = mapGet(returnCounts, node);
      if (returns === undefined) return;
      if (returns >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate(TREE_KEPT_CHANGING);
      mapSet(returnCounts, node, returns + 1);
    };

    const unmarkVisited = (node) => {
      if (!visitedNodes) return;
      setDelete(visitedNodes, node);
      if (mapGet(returnCounts, node) === undefined) {
        mapSet(returnCounts, node, 0);
      }
    };

    const sanitizeUnvisitedIn = (container, inShadow, root, original) => {
      const iterator = createNodeIterator(container);
      let node;
      while ((node = iterator.nextNode())) {
        if (!setHas(original, node) || setHas(visitedNodes, node)) continue;
        if (inShadow) runShadowNodeHooks(node);
        sanitizeNode(node, root);
      }
    };

    const sanitizeUnvisitedNodes = (root, before) => {
      const visited = visitedNodes;
      let original = null;
      const getOriginal = () => {
        if (!original) {
          original = setCreate();
          arrayForEach(before, (beforeNode) => setAdd(original, beforeNode));
        }
        return original;
      };

      for (let round = 0; ; round++) {
        const live = collectLiveNodes(root);
        const containers = [root];
        let pending = false;

        arrayForEach(live, (node) => {
          if (readNodeType(node) === NODE_TYPE.documentFragment) {
            arrayPush(containers, node);
          } else if (!pending && !setHas(visited, node)) {
            pending = setHas(getOriginal(), node);
          }
        });

        if (!pending) return;
        if (round >= MAX_UNVISITED_ROUNDS) throw typeErrorCreate(TREE_KEPT_CHANGING);

        arrayForEach(containers, (container, index) => {
          sanitizeUnvisitedIn(container, index > 0, root, getOriginal());
        });
      }
    };

    const neutralizePatchLinkage = (root) => {
      if (!isSafeForXml()) return;
      walkTree(root, (node) => {
        const nodeType = readNodeType(node);
        if (
          nodeType === NODE_TYPE.processingInstruction ||
          (nodeType === NODE_TYPE.comment &&
            regExpTest(EXPRESSIONS.COMMENT_MARKUP_PROBE, node.data))
        ) {
          const parentNode = node === root ? null : getParentNode(node);
          if (parentNode) {
            arrayPush(getRemoved(), { element: node });
            removeChild(parentNode, node);
          }
          return false;
        }
        if (nodeType === NODE_TYPE.element) {
          const lcTag = transformCase(readNodeName(node));
          try {
            if (node.hasAttribute && node.hasAttribute('patchsrc')) {
              node.removeAttribute('patchsrc');
            }
            if (
              node.hasAttribute &&
              node.hasAttribute('for') &&
              isPatchLinkageAttribute('for', lcTag)
            ) {
              node.removeAttribute('for');
            }
          } catch (_) {}
        }
        return true;
      });
    };

    return {
      saveTracking,
      startTracking,
      restoreTracking,
      markVisited,
      unmarkVisited,
      neutralizeSubtree,
      neutralizePatchLinkage,
      collectLiveNodes,
      observeMirrorTargets,
      neutralizeMirrorCopies,
      sanitizeUnvisitedNodes,
      neutralizeDiscarded,
      failClosed,
    };
  }

  // ==================== purifier.js ====================
  const LITERAL_TEXT_ELEMENT_NAMES = [
    'style', 'script', 'xmp', 'iframe', 'noembed', 'noframes', 'plaintext', 'noscript',
  ];
  const LITERAL_TEXT_ELEMENTS = freeze(addToSet({}, LITERAL_TEXT_ELEMENT_NAMES));
  const ESCAPABLE_TEXT_ELEMENTS = freeze(addToSet({}, ['textarea', 'title']));
  const VOID_ELEMENTS = freeze(
    addToSet({}, [
      'area', 'base', 'basefont', 'bgsound', 'br', 'col', 'embed', 'frame', 'hr', 'img',
      'input', 'keygen', 'link', 'meta', 'param', 'source', 'track', 'wbr',
    ])
  );

  const getGlobal = () => (typeof window === 'undefined' ? null : window);

  const _createTrustedTypesPolicy = (trustedTypes, purifyHostElement) => {
    if (
      typeof trustedTypes !== 'object' ||
      typeof trustedTypes.createPolicy !== 'function'
    ) {
      return null;
    }
    let suffix = null;
    const ATTR_NAME = 'data-tt-policy-suffix';
    if (purifyHostElement && purifyHostElement.hasAttribute(ATTR_NAME)) {
      suffix = purifyHostElement.getAttribute(ATTR_NAME);
    }
    const policyName = 'dompurify' + (suffix ? '#' + suffix : '');
    try {
      return trustedTypes.createPolicy(policyName, {
        createHTML(html) {
          return html;
        },
        createScriptURL(scriptUrl) {
          return scriptUrl;
        },
      });
    } catch (_) {
      console.warn('TrustedTypes policy ' + policyName + ' could not be created.');
      return null;
    }
  };

  const _createHooksMap = () => ({
    afterSanitizeAttributes: [],
    afterSanitizeElements: [],
    afterSanitizeShadowDOM: [],
    beforeSanitizeAttributes: [],
    beforeSanitizeElements: [],
    beforeSanitizeShadowDOM: [],
    uponSanitizeAttribute: [],
    uponSanitizeElement: [],
    uponSanitizeShadowNode: [],
  });

  const _resolveSetOption = (cfg, key, fallback, options) =>
    objectHasOwnProperty(cfg, key) && arrayIsArray(cfg[key])
      ? addToSet(
          options.base ? cloneSet(options.base) : {},
          cfg[key],
          options.transform
        )
      : fallback;

  const _resolveObjectOption = (cfg, key, fallback) => {
    const value = objectHasOwnProperty(cfg, key) ? cfg[key] : undefined;
    return value && typeof value === 'object' ? clone(value) : fallback;
  };

  function createDOMPurify(window = getGlobal()) {
    const DOMPurify = (root) => createDOMPurify(root);
    DOMPurify.version = VERSION;
    DOMPurify.removed = [];

    if (
      !window ||
      !window.document ||
      window.document.nodeType !== NODE_TYPE.document ||
      !window.Element
    ) {
      DOMPurify.isSupported = false;
      return DOMPurify;
    }

    let { document } = window;
    const originalDocument = document;
    const {
      HTMLTemplateElement,
      Node,
      Element,
      NodeFilter,
      DOMParser,
      MutationObserver,
      trustedTypes,
    } = window;

    const ElementPrototype = Element.prototype;
    const removeChild = lookupGetter(ElementPrototype, 'removeChild');
    const removeAttributeNode = lookupGetter(ElementPrototype, 'removeAttributeNode');
    const getNextSibling = lookupGetter(ElementPrototype, 'nextSibling');
    const closest = lookupGetter(ElementPrototype, 'closest');
    const getChildNodes = lookupGetter(ElementPrototype, 'childNodes');
    const getParentNode = lookupGetter(ElementPrototype, 'parentNode');
    const getShadowRoot = lookupGetter(ElementPrototype, 'shadowRoot');
    const getAttributes = lookupGetter(ElementPrototype, 'attributes');
    const getNodeType =
      Node && Node.prototype ? lookupGetter(Node.prototype, 'nodeType') : null;
    const getNodeName =
      Node && Node.prototype ? lookupGetter(Node.prototype, 'nodeName') : null;
    const getOwnerDocument =
      Node && Node.prototype ? lookupGetter(Node.prototype, 'ownerDocument') : null;

    const _readNodeType = (node) => (getNodeType ? getNodeType(node) : node.nodeType);
    const _readNodeName = (node) => (getNodeName ? getNodeName(node) : node.nodeName);

    const hostScript = originalDocument.currentScript;
    const currentScript =
      hostScript &&
      getNodeName &&
      stringToLowerCase(getNodeName(hostScript)) === 'script'
        ? hostScript
        : null;

    const getNamespaceURI = lookupAccessor(ElementPrototype, 'namespaceURI');
    const _readNamespaceURI = (element) =>
      getNamespaceURI ? getNamespaceURI(element) : element.namespaceURI;

    const _readAttributes = (node) =>
      _readNodeType(node) === NODE_TYPE.element ? getAttributes(node) : null;

    if (typeof HTMLTemplateElement === 'function') {
      const template = document.createElement('template');
      if (template.content && template.content.ownerDocument) {
        document = template.content.ownerDocument;
      }
    }

    let trustedTypesPolicy;
    let emptyHTML = '';
    let defaultTrustedTypesPolicy;
    let defaultTrustedTypesPolicyResolved = false;
    let IN_TRUSTED_TYPES_POLICY = 0;

    const _assertNotInTrustedTypesPolicy = () => {
      if (IN_TRUSTED_TYPES_POLICY > 0) {
        throw typeErrorCreate(
          'A configured TRUSTED_TYPES_POLICY callback must not call DOMPurify.sanitize.'
        );
      }
    };

    const _callTrustedTypesPolicy = (method, value) => {
      _assertNotInTrustedTypesPolicy();
      IN_TRUSTED_TYPES_POLICY++;
      try {
        return trustedTypesPolicy[method](value);
      } finally {
        IN_TRUSTED_TYPES_POLICY--;
      }
    };

    const _createTrustedHTML = (html) => _callTrustedTypesPolicy('createHTML', html);
    const _createTrustedScriptURL = (url) =>
      _callTrustedTypesPolicy('createScriptURL', url);

    const _signOutput = (html) =>
      trustedTypesPolicy && RETURN_TRUSTED_TYPE ? _createTrustedHTML(html) : html;

    const _getDefaultTrustedTypesPolicy = () => {
      if (!defaultTrustedTypesPolicyResolved) {
        defaultTrustedTypesPolicy = _createTrustedTypesPolicy(
          trustedTypes,
          currentScript
        );
        defaultTrustedTypesPolicyResolved = true;
      }
      return defaultTrustedTypesPolicy;
    };

    const {
      implementation,
      createNodeIterator,
      createDocumentFragment,
      getElementsByTagName,
    } = document;
    const { importNode } = originalDocument;

    let hooks = _createHooksMap();
    DOMPurify.isSupported =
      Boolean(implementation) && typeof implementation.createDocument === 'function';

    const {
      MUSTACHE_EXPR,
      ERB_EXPR,
      TMPLIT_EXPR,
      DATA_ATTR,
      ARIA_ATTR,
      IS_SCRIPT_OR_DATA,
      ATTR_WHITESPACE,
      CUSTOM_ELEMENT,
    } = EXPRESSIONS;

    let { IS_ALLOWED_URI } = EXPRESSIONS;
    let ALLOWED_TAGS = null;
    const DEFAULT_ALLOWED_TAGS = addToSet({}, [
      ...TAGS.html,
      ...TAGS.svg,
      ...TAGS.svgFilters,
      ...TAGS.mathMl,
      ...TAGS.text,
    ]);

    let ALLOWED_ATTR = null;
    const DEFAULT_ALLOWED_ATTR = addToSet({}, [
      ...ATTRS.html,
      ...ATTRS.svg,
      ...ATTRS.mathMl,
      ...ATTRS.xml,
    ]);

    let CUSTOM_ELEMENT_HANDLING = null;
    let FORBID_TAGS = null;
    let FORBID_ATTR = null;
    let extraTagCheck = null;
    let extraAttrCheck = null;
    let ALLOW_ARIA_ATTR = true;
    let ALLOW_DATA_ATTR = true;
    let ALLOW_UNKNOWN_PROTOCOLS = false;
    let ALLOW_SELF_CLOSE_IN_ATTR = true;
    let SAFE_FOR_TEMPLATES = false;
    let SAFE_FOR_XML = true;
    let WHOLE_DOCUMENT = false;
    let SET_CONFIG = false;
    let SET_CONFIG_ALLOWED_TAGS = null;
    let SET_CONFIG_ALLOWED_ATTR = null;
    let FORCE_BODY = false;
    let RETURN_DOM = false;
    let RETURN_DOM_FRAGMENT = false;
    let RETURN_TRUSTED_TYPE = false;
    let SANITIZE_DOM = true;
    let SANITIZE_NAMED_PROPS = false;
    const SANITIZE_NAMED_PROPS_PREFIX = 'user-content-';
    let KEEP_CONTENT = true;
    let IN_PLACE = false;
    let SANITIZED_SHADOW_ROOTS = null;
    let USE_PROFILES = false;
    let FORBID_CONTENTS = null;

    const DEFAULT_FORBID_CONTENTS = addToSet({}, [
      'annotation-xml', 'audio', 'colgroup', 'desc', 'foreignobject', 'head', 'iframe',
      'math', 'mi', 'mn', 'mo', 'ms', 'mtext', 'noembed', 'noframes', 'noscript',
      'plaintext', 'script', 'selectedcontent', 'style', 'svg', 'template', 'thead',
      'title', 'video', 'xmp',
    ]);

    let DATA_URI_TAGS = null;
    const DEFAULT_DATA_URI_TAGS = addToSet({}, [
      'audio', 'video', 'img', 'source', 'image', 'track',
    ]);

    let URI_SAFE_ATTRIBUTES = null;
    const DEFAULT_URI_SAFE_ATTRIBUTES = addToSet({}, [
      'alt', 'class', 'for', 'id', 'label', 'name', 'pattern', 'placeholder', 'role',
      'summary', 'title', 'value', 'style', 'xmlns',
    ]);

    const MATHML_NAMESPACE = 'http://www.w3.org/1998/Math/MathML';
    const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
    const HTML_NAMESPACE = 'http://www.w3.org/1999/xhtml';
    let NAMESPACE = HTML_NAMESPACE;

    let ALLOWED_NAMESPACES = null;
    const DEFAULT_ALLOWED_NAMESPACES = addToSet(
      {},
      [MATHML_NAMESPACE, SVG_NAMESPACE, HTML_NAMESPACE],
      stringToString
    );

    const DEFAULT_MATHML_TEXT_INTEGRATION_POINTS = freeze(
      addToSet({}, ['mi', 'mo', 'mn', 'ms', 'mtext'])
    );
    let MATHML_TEXT_INTEGRATION_POINTS = null;

    const DEFAULT_HTML_INTEGRATION_POINTS = freeze(
      addToSet({}, ['annotation-xml'])
    );
    let HTML_INTEGRATION_POINTS = null;
    const DEFAULT_CUSTOM_ELEMENT_HANDLING = freeze(create(null));

    const COMMON_SVG_AND_HTML_ELEMENTS = addToSet({}, [
      'title', 'style', 'font', 'a', 'script',
    ]);

    let PARSER_MEDIA_TYPE = null;
    const SUPPORTED_PARSER_MEDIA_TYPES = ['application/xhtml+xml', 'text/html'];
    const DEFAULT_PARSER_MEDIA_TYPE = 'text/html';
    let transformCaseFunc = null;
    let CONFIG = null;
    let ACTIVE_CONFIG = null;

    const formElement = document.createElement('form');
    const isRegexOrFunction = (v) => v instanceof RegExp || v instanceof Function;

    const _parseConfig = (cfg = {}) => {
      if (!cfg || typeof cfg !== 'object') cfg = {};
      cfg = clone(cfg);

      PARSER_MEDIA_TYPE =
        SUPPORTED_PARSER_MEDIA_TYPES.indexOf(cfg.PARSER_MEDIA_TYPE) === -1
          ? DEFAULT_PARSER_MEDIA_TYPE
          : cfg.PARSER_MEDIA_TYPE;

      transformCaseFunc =
        PARSER_MEDIA_TYPE === 'application/xhtml+xml'
          ? stringToString
          : stringToLowerCase;

      ALLOWED_TAGS = _resolveSetOption(cfg, 'ALLOWED_TAGS', DEFAULT_ALLOWED_TAGS, {
        transform: transformCaseFunc,
      });
      ALLOWED_ATTR = _resolveSetOption(cfg, 'ALLOWED_ATTR', DEFAULT_ALLOWED_ATTR, {
        transform: transformCaseFunc,
      });
      ALLOWED_NAMESPACES = _resolveSetOption(
        cfg,
        'ALLOWED_NAMESPACES',
        DEFAULT_ALLOWED_NAMESPACES,
        { transform: stringToString }
      );
      URI_SAFE_ATTRIBUTES = _resolveSetOption(
        cfg,
        'ADD_URI_SAFE_ATTR',
        DEFAULT_URI_SAFE_ATTRIBUTES,
        { transform: transformCaseFunc, base: DEFAULT_URI_SAFE_ATTRIBUTES }
      );
      DATA_URI_TAGS = _resolveSetOption(
        cfg,
        'ADD_DATA_URI_TAGS',
        DEFAULT_DATA_URI_TAGS,
        { transform: transformCaseFunc, base: DEFAULT_DATA_URI_TAGS }
      );
      FORBID_CONTENTS = _resolveSetOption(
        cfg,
        'FORBID_CONTENTS',
        DEFAULT_FORBID_CONTENTS,
        { transform: transformCaseFunc }
      );
      FORBID_TAGS = _resolveSetOption(cfg, 'FORBID_TAGS', create(null), {
        transform: transformCaseFunc,
      });
      FORBID_ATTR = _resolveSetOption(cfg, 'FORBID_ATTR', create(null), {
        transform: transformCaseFunc,
      });
      USE_PROFILES = objectHasOwnProperty(cfg, 'USE_PROFILES')
        ? cfg.USE_PROFILES && typeof cfg.USE_PROFILES === 'object'
          ? clone(cfg.USE_PROFILES)
          : cfg.USE_PROFILES
        : false;

      ALLOW_ARIA_ATTR = cfg.ALLOW_ARIA_ATTR !== false;
      ALLOW_DATA_ATTR = cfg.ALLOW_DATA_ATTR !== false;
      ALLOW_UNKNOWN_PROTOCOLS = cfg.ALLOW_UNKNOWN_PROTOCOLS || false;
      ALLOW_SELF_CLOSE_IN_ATTR = cfg.ALLOW_SELF_CLOSE_IN_ATTR !== false;
      SAFE_FOR_TEMPLATES = cfg.SAFE_FOR_TEMPLATES || false;
      SAFE_FOR_XML = cfg.SAFE_FOR_XML !== false;
      WHOLE_DOCUMENT = cfg.WHOLE_DOCUMENT || false;
      RETURN_DOM = cfg.RETURN_DOM || false;
      RETURN_DOM_FRAGMENT = cfg.RETURN_DOM_FRAGMENT || false;
      RETURN_TRUSTED_TYPE = cfg.RETURN_TRUSTED_TYPE || false;
      FORCE_BODY = cfg.FORCE_BODY || false;
      SANITIZE_DOM = cfg.SANITIZE_DOM !== false;
      SANITIZE_NAMED_PROPS = cfg.SANITIZE_NAMED_PROPS || false;
      KEEP_CONTENT = cfg.KEEP_CONTENT !== false;
      IN_PLACE = cfg.IN_PLACE || false;
      IS_ALLOWED_URI = isRegex(cfg.ALLOWED_URI_REGEXP)
        ? cfg.ALLOWED_URI_REGEXP
        : EXPRESSIONS.IS_ALLOWED_URI;
      NAMESPACE = typeof cfg.NAMESPACE === 'string' ? cfg.NAMESPACE : HTML_NAMESPACE;

      MATHML_TEXT_INTEGRATION_POINTS = _resolveObjectOption(
        cfg,
        'MATHML_TEXT_INTEGRATION_POINTS',
        DEFAULT_MATHML_TEXT_INTEGRATION_POINTS
      );
      HTML_INTEGRATION_POINTS = _resolveObjectOption(
        cfg,
        'HTML_INTEGRATION_POINTS',
        DEFAULT_HTML_INTEGRATION_POINTS
      );

      const customElementHandling = _resolveObjectOption(
        cfg,
        'CUSTOM_ELEMENT_HANDLING',
        DEFAULT_CUSTOM_ELEMENT_HANDLING
      );
      CUSTOM_ELEMENT_HANDLING = create(null);
      if (
        objectHasOwnProperty(customElementHandling, 'tagNameCheck') &&
        isRegexOrFunction(customElementHandling.tagNameCheck)
      ) {
        CUSTOM_ELEMENT_HANDLING.tagNameCheck = customElementHandling.tagNameCheck;
      }
      if (
        objectHasOwnProperty(customElementHandling, 'attributeNameCheck') &&
        isRegexOrFunction(customElementHandling.attributeNameCheck)
      ) {
        CUSTOM_ELEMENT_HANDLING.attributeNameCheck =
          customElementHandling.attributeNameCheck;
      }
      if (
        objectHasOwnProperty(customElementHandling, 'allowCustomizedBuiltInElements') &&
        typeof customElementHandling.allowCustomizedBuiltInElements === 'boolean'
      ) {
        CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements =
          customElementHandling.allowCustomizedBuiltInElements;
      }
      seal(CUSTOM_ELEMENT_HANDLING);

      if (SAFE_FOR_TEMPLATES) ALLOW_DATA_ATTR = false;
      if (RETURN_DOM_FRAGMENT) RETURN_DOM = true;

      if (USE_PROFILES) {
        if (
          (objectHasOwnProperty(cfg, 'ALLOWED_TAGS') ||
            objectHasOwnProperty(cfg, 'ALLOWED_ATTR')) &&
          typeof console !== 'undefined' &&
          typeof console.warn === 'function'
        ) {
          console.warn(
            'DOMPurify: USE_PROFILES overrides ALLOWED_TAGS and ALLOWED_ATTR. Do not use these options together.'
          );
        }
        ALLOWED_TAGS = addToSet({}, TAGS.text);
        ALLOWED_ATTR = create(null);
        if (USE_PROFILES.html === true) {
          addToSet(ALLOWED_TAGS, TAGS.html);
          addToSet(ALLOWED_ATTR, ATTRS.html);
        }
        if (USE_PROFILES.svg === true) {
          addToSet(ALLOWED_TAGS, TAGS.svg);
          addToSet(ALLOWED_ATTR, ATTRS.svg);
          addToSet(ALLOWED_ATTR, ATTRS.xml);
        }
        if (USE_PROFILES.svgFilters === true) {
          addToSet(ALLOWED_TAGS, TAGS.svgFilters);
          addToSet(ALLOWED_ATTR, ATTRS.svg);
          addToSet(ALLOWED_ATTR, ATTRS.xml);
        }
        if (USE_PROFILES.mathMl === true) {
          addToSet(ALLOWED_TAGS, TAGS.mathMl);
          addToSet(ALLOWED_ATTR, ATTRS.mathMl);
          addToSet(ALLOWED_ATTR, ATTRS.xml);
        }
      }

      extraTagCheck = null;
      extraAttrCheck = null;

      if (objectHasOwnProperty(cfg, 'ADD_TAGS')) {
        if (typeof cfg.ADD_TAGS === 'function') {
          extraTagCheck = cfg.ADD_TAGS;
        } else if (arrayIsArray(cfg.ADD_TAGS)) {
          if (ALLOWED_TAGS === DEFAULT_ALLOWED_TAGS) {
            ALLOWED_TAGS = cloneSet(ALLOWED_TAGS);
          }
          addToSet(ALLOWED_TAGS, cfg.ADD_TAGS, transformCaseFunc);
        }
      }

      if (objectHasOwnProperty(cfg, 'ADD_ATTR')) {
        if (typeof cfg.ADD_ATTR === 'function') {
          extraAttrCheck = cfg.ADD_ATTR;
        } else if (arrayIsArray(cfg.ADD_ATTR)) {
          if (ALLOWED_ATTR === DEFAULT_ALLOWED_ATTR) {
            ALLOWED_ATTR = cloneSet(ALLOWED_ATTR);
          }
          addToSet(ALLOWED_ATTR, cfg.ADD_ATTR, transformCaseFunc);
        }
      }

      if (
        objectHasOwnProperty(cfg, 'ADD_FORBID_CONTENTS') &&
        arrayIsArray(cfg.ADD_FORBID_CONTENTS)
      ) {
        if (FORBID_CONTENTS === DEFAULT_FORBID_CONTENTS) {
          FORBID_CONTENTS = cloneSet(FORBID_CONTENTS);
        }
        addToSet(FORBID_CONTENTS, cfg.ADD_FORBID_CONTENTS, transformCaseFunc);
      }

      if (KEEP_CONTENT) ALLOWED_TAGS['#text'] = true;
      if (WHOLE_DOCUMENT) addToSet(ALLOWED_TAGS, ['html', 'head', 'body']);
      if (ALLOWED_TAGS.table) {
        ALLOWED_TAGS.tbody = true;
        delete FORBID_TAGS.tbody;
      }

      if (cfg.TRUSTED_TYPES_POLICY) {
        if (
          typeof cfg.TRUSTED_TYPES_POLICY.createHTML !== 'function' ||
          typeof cfg.TRUSTED_TYPES_POLICY.createScriptURL !== 'function'
        ) {
          throw typeErrorCreate('TRUSTED_TYPES_POLICY requires createHTML & createScriptURL.');
        }
        const previous = trustedTypesPolicy;
        trustedTypesPolicy = cfg.TRUSTED_TYPES_POLICY;
        try {
          emptyHTML = _createTrustedHTML('');
        } catch (error) {
          trustedTypesPolicy = previous;
          throw error;
        }
      } else if (cfg.TRUSTED_TYPES_POLICY === null) {
        trustedTypesPolicy = undefined;
        emptyHTML = '';
      } else {
        if (trustedTypesPolicy === undefined) {
          trustedTypesPolicy = _getDefaultTrustedTypesPolicy();
        }
        if (trustedTypesPolicy && typeof emptyHTML === 'string') {
          emptyHTML = _createTrustedHTML('');
        }
      }

      CONFIG = freeze(cfg);
    };

    const ALL_SVG_TAGS = addToSet({}, [
      ...TAGS.svg,
      ...TAGS.svgFilters,
      ...TAGS.svgDisallowed,
    ]);
    const ALL_MATHML_TAGS = addToSet({}, [
      ...TAGS.mathMl,
      ...TAGS.mathMlDisallowed,
    ]);

    const _checkSvgNamespace = (tagName, parentNamespace, parentTagName) => {
      if (parentNamespace === HTML_NAMESPACE) return tagName === 'svg';
      if (parentNamespace === MATHML_NAMESPACE) {
        return (
          tagName === 'svg' &&
          (parentTagName === 'annotation-xml' ||
            MATHML_TEXT_INTEGRATION_POINTS[parentTagName])
        );
      }
      return Boolean(ALL_SVG_TAGS[tagName]);
    };

    const _checkMathMlNamespace = (tagName, parentNamespace, parentTagName) => {
      if (parentNamespace === HTML_NAMESPACE) return tagName === 'math';
      if (parentNamespace === SVG_NAMESPACE) {
        return tagName === 'math' && HTML_INTEGRATION_POINTS[parentTagName];
      }
      return Boolean(ALL_MATHML_TAGS[tagName]);
    };

    const _checkHtmlNamespace = (tagName, parentNamespace, parentTagName) => {
      if (
        parentNamespace === SVG_NAMESPACE &&
        !HTML_INTEGRATION_POINTS[parentTagName]
      ) {
        return false;
      }
      if (
        parentNamespace === MATHML_NAMESPACE &&
        !MATHML_TEXT_INTEGRATION_POINTS[parentTagName]
      ) {
        return false;
      }
      return (
        !ALL_MATHML_TAGS[tagName] &&
        (COMMON_SVG_AND_HTML_ELEMENTS[tagName] || !ALL_SVG_TAGS[tagName])
      );
    };

    const _checkValidNamespace = (element) => {
      const elementNamespace = _readNamespaceURI(element);
      const tagName = stringToLowerCase(_readNodeName(element));
      const parentNode = getParentNode(element);
      let parentNamespace = NAMESPACE;
      let parentTagName = 'template';
      if (parentNode && _readNodeType(parentNode) === NODE_TYPE.element) {
        parentNamespace = _readNamespaceURI(parentNode);
        parentTagName = stringToLowerCase(_readNodeName(parentNode));
      }
      if (!ALLOWED_NAMESPACES[elementNamespace]) return false;
      if (elementNamespace === SVG_NAMESPACE) {
        return _checkSvgNamespace(tagName, parentNamespace, parentTagName);
      }
      if (elementNamespace === MATHML_NAMESPACE) {
        return _checkMathMlNamespace(tagName, parentNamespace, parentTagName);
      }
      if (elementNamespace === HTML_NAMESPACE) {
        return _checkHtmlNamespace(tagName, parentNamespace, parentTagName);
      }
      return PARSER_MEDIA_TYPE === 'application/xhtml+xml';
    };

    const _forceRemove = (node) => {
      arrayPush(DOMPurify.removed, { element: node });
      inPlaceTree.unmarkVisited(node);
      const parentNode = node ? getParentNode(node) : null;
      if (!parentNode) {
        throw typeErrorCreate('node could not be detached; refusing to sanitize in place');
      }
      removeChild(parentNode, node);
    };

    const _stripAttributeNode = (element, attribute, name) => {
      try {
        removeAttributeNode(element, attribute);
      } catch (_) {
        try {
          element.removeAttribute(name);
        } catch (_) {}
      }
    };

    const _removeAttribute = (name, element, attr) => {
      if (!attr) {
        try {
          attr = element.getAttributeNode(name);
        } catch (_) {
          attr = null;
        }
      }
      arrayPush(DOMPurify.removed, { attribute: attr || null, from: element });
      if (attr) {
        _stripAttributeNode(element, attr, name);
      } else {
        try {
          element.removeAttribute(name);
        } catch (_) {}
      }
      if (name === 'is') {
        if (RETURN_DOM || RETURN_DOM_FRAGMENT) {
          try {
            _forceRemove(element);
          } catch (_) {}
        } else {
          try {
            element.setAttribute(name, '');
          } catch (_) {}
        }
      }
    };

    const _isPatchLinkageAttribute = (lcName, lcTag) => {
      if (!SAFE_FOR_XML) return false;
      if (lcName === 'patchsrc') return true;
      return lcName === 'for' && lcTag !== 'label' && lcTag !== 'output';
    };

    const inPlaceTree = createInPlaceSanitizer({
      getAttributes,
      getChildNodes,
      getParentNode,
      getShadowRoot,
      removeChild,
      MutationObserver,
      readNodeType: _readNodeType,
      readNodeName: _readNodeName,
      isDocumentFragment: (value) => _isDocumentFragment(value),
      stripAttributeNode: _stripAttributeNode,
      isPatchLinkageAttribute: _isPatchLinkageAttribute,
      transformCase: (name) => transformCaseFunc(name),
      isAllowedAttribute: (name) => Boolean(ALLOWED_ATTR[transformCaseFunc(name)]),
      isSafeForXml: () => SAFE_FOR_XML,
      getRemoved: () => DOMPurify.removed,
      createNodeIterator: (root) => _createNodeIterator(root),
      sanitizeNode(node, root) {
        _sanitizeNode(node, root);
      },
      runShadowNodeHooks(node) {
        _executeHooks(hooks.uponSanitizeShadowNode, node, null);
      },
    });

    const _removeForceBodyMarker = (body) => {
      const marker = getChildNodes(body)[0];
      if (marker && stringToLowerCase(_readNodeName(marker)) === 'remove') {
        _forceRemove(marker);
      }
    };

    const _initDocument = (dirty) => {
      let doc = null;
      let leadingWhitespace = null;

      if (FORCE_BODY) {
        dirty = '<remove></remove>' + dirty;
      } else {
        const matches = stringMatch(dirty, EXPRESSIONS.LEADING_WHITESPACE);
        leadingWhitespace = matches && matches[0];
      }

      if (
        PARSER_MEDIA_TYPE === 'application/xhtml+xml' &&
        NAMESPACE === HTML_NAMESPACE
      ) {
        dirty =
          '<html xmlns="http://www.w3.org/1999/xhtml"><head></head><body>' +
          dirty +
          '</body></html>';
      }

      const dirtyPayload = trustedTypesPolicy ? _createTrustedHTML(dirty) : dirty;
      if (NAMESPACE === HTML_NAMESPACE) {
        try {
          doc = new DOMParser().parseFromString(dirtyPayload, PARSER_MEDIA_TYPE);
        } catch (_) {}
      }

      if (!doc || !doc.documentElement) {
        doc = implementation.createDocument(NAMESPACE, 'template', null);
        try {
          doc.documentElement.innerHTML = dirtyPayload;
        } catch (_) {}
      }

      const body = doc.body || doc.documentElement;
      if (FORCE_BODY) _removeForceBodyMarker(body);
      if (dirty && leadingWhitespace) {
        body.insertBefore(
          document.createTextNode(leadingWhitespace),
          body.childNodes[0] || null
        );
      }

      if (NAMESPACE === HTML_NAMESPACE) {
        return getElementsByTagName.call(doc, WHOLE_DOCUMENT ? 'html' : 'body')[0];
      }
      return WHOLE_DOCUMENT ? doc.documentElement : body;
    };

    const _createNodeIterator = (root, characterDataOnly = false) => {
      const doc = getOwnerDocument ? getOwnerDocument(root) : root.ownerDocument;
      return createNodeIterator.call(
        doc || root,
        root,
        (characterDataOnly ? 0 : NodeFilter.SHOW_ELEMENT) |
          NodeFilter.SHOW_COMMENT |
          NodeFilter.SHOW_TEXT |
          NodeFilter.SHOW_PROCESSING_INSTRUCTION |
          NodeFilter.SHOW_CDATA_SECTION,
        null
      );
    };

    const _stripTemplateExpressions = (value) => {
      value = stringReplace(value, MUSTACHE_EXPR, ' ');
      value = stringReplace(value, ERB_EXPR, ' ');
      value = stringReplace(value, TMPLIT_EXPR, ' ');
      return value;
    };

    const _scrubTemplateExpressions = (node) => {
      _scrubOwnCharacterData(node);
      const templates = node.querySelectorAll?.('template');
      if (templates) {
        arrayForEach(templates, (tmpl) => {
          if (_isDocumentFragment(tmpl.content)) {
            _scrubTemplateExpressions(tmpl.content);
          }
        });
      }
    };

    const TABLE_STRUCTURE = 'table,tbody,thead,tfoot,tr,colgroup';
    const TABLE_REORDERING_PARTS =
      'caption caption,caption col,caption colgroup,caption tbody,caption td,caption tfoot,caption th,caption thead,caption tr,' +
      'td caption,td col,td colgroup,td tbody,td td,td tfoot,td th,td thead,td tr,' +
      'th caption,th col,th colgroup,th tbody,th td,th tfoot,th th,th thead,th tr';
    const TABLE_CONTENT = addToSet({}, [
      'caption', 'colgroup', 'col', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th',
      'style', 'script', 'template',
    ]);

    const _fosterTableContent = (root) => {
      if (PARSER_MEDIA_TYPE === 'application/xhtml+xml') return;
      const structures = root.querySelectorAll?.(TABLE_STRUCTURE);
      if (!structures || structures.length === 0) return;

      arrayForEach(structures, (structure) => {
        arrayForEach(arraySlice(getChildNodes(structure)), (child) => {
          const nodeType = _readNodeType(child);
          const misplaced =
            nodeType === NODE_TYPE.text
              ? regExpTest(EXPRESSIONS.NON_WHITESPACE, child.data)
              : nodeType === NODE_TYPE.element &&
                !TABLE_CONTENT[stringToLowerCase(_readNodeName(child))];
          if (!misplaced) return;

          let table = structure;
          while (table && stringToLowerCase(_readNodeName(table)) !== 'table') {
            table = table === root ? null : getParentNode(table);
          }
          const tableParent = table && table !== root ? getParentNode(table) : null;
          if (tableParent) {
            try {
              tableParent.insertBefore(child, table);
            } catch (_) {}
          }
        });
      });
    };

    const _tablePartReorders = (root) => {
      if (PARSER_MEDIA_TYPE === 'application/xhtml+xml') return false;
      const parts = root.querySelectorAll?.(TABLE_REORDERING_PARTS);
      if (!parts || parts.length === 0) return false;
      let reorders = false;
      arrayForEach(parts, (part) => {
        if (reorders) return;
        const parent = getParentNode(part);
        const nearest =
          parent && _readNodeType(parent) === NODE_TYPE.element
            ? closest(parent, 'table,caption,td,th')
            : null;
        if (nearest && stringToLowerCase(_readNodeName(nearest)) !== 'table') {
          reorders = true;
        }
      });
      return reorders;
    };

    const MARKER_TAIL_CHARS = '{}%$<';
    const MARKER_HEAD_CHARS = '{}%>';

    const _mayFormMarker = (trailing, leading) =>
      (stringIndexOf(trailing, '{') !== -1 && stringIndexOf(leading, '{') !== -1) ||
      (stringIndexOf(trailing, '}') !== -1 && stringIndexOf(leading, '}') !== -1) ||
      (stringIndexOf(trailing, '$') !== -1 && stringIndexOf(leading, '{') !== -1) ||
      (stringIndexOf(trailing, '<') !== -1 && stringIndexOf(leading, '%') !== -1) ||
      (stringIndexOf(trailing, '%') !== -1 && stringIndexOf(leading, '>') !== -1);

    const _scrubOwnCharacterData = (node) => {
      _fosterTableContent(node);
      node.normalize();
      const walker = _createNodeIterator(node, true);
      let previousText = null;
      const trailingHalfNodes = [];
      let trailingChars = '';
      let leadingChars = '';

      let currentNode = walker.nextNode();
      while (currentNode) {
        let { data } = currentNode;
        if (regExpTest(EXPRESSIONS.NUL, data)) {
          data = stringReplace(data, EXPRESSIONS.NUL, '');
          currentNode.data = data;
        }
        if (regExpTest(EXPRESSIONS.TMPL_MARKER, data)) {
          data = _stripTemplateExpressions(data);
          currentNode.data = data;
        }
        if (data && _readNodeType(currentNode) === NODE_TYPE.text) {
          const first = data[0];
          const last = data.slice(-1);
          if (stringIndexOf(MARKER_TAIL_CHARS, last) !== -1) {
            trailingChars += last;
            arrayPush(trailingHalfNodes, currentNode);
          }
          if (stringIndexOf(MARKER_HEAD_CHARS, first) !== -1) {
            leadingChars += first;
          }
          if (previousText) {
            const tail = previousText.data;
            const boundary = tail[tail.length - 1] + data[0];
            if (regExpTest(EXPRESSIONS.TMPL_MARKER, boundary)) {
              previousText.data = _stripTemplateExpressions(tail + data[0]);
            }
          }
          previousText = currentNode;
        }
        currentNode = walker.nextNode();
      }

      if (_mayFormMarker(trailingChars, leadingChars) && _tablePartReorders(node)) {
        arrayForEach(trailingHalfNodes, (textNode) => {
          textNode.data = stringReplace(
            textNode.data,
            EXPRESSIONS.TMPL_MARKER_TRAILING,
            ''
          );
        });
      }
    };

    const _isClobbered = (element) => {
      const realTagName = getNodeName ? getNodeName(element) : null;
      if (typeof realTagName !== 'string') return false;
      if (transformCaseFunc(realTagName) !== 'form') return false;
      return (
        typeof element.nodeName !== 'string' ||
        typeof element.textContent !== 'string' ||
        typeof element.removeChild !== 'function' ||
        element.attributes !== getAttributes(element) ||
        typeof element.removeAttribute !== 'function' ||
        typeof element.removeAttributeNode !== 'function' ||
        typeof element.getAttributeNode !== 'function' ||
        typeof element.setAttribute !== 'function' ||
        typeof element.namespaceURI !== 'string' ||
        typeof element.insertBefore !== 'function' ||
        typeof element.hasChildNodes !== 'function' ||
        element.nodeType !== getNodeType(element) ||
        element.childNodes !== getChildNodes(element)
      );
    };

    const _nodeTypeOf = (value) => {
      if (!getNodeType || typeof value !== 'object' || value === null) return null;
      try {
        const nodeType = getNodeType(value);
        return typeof nodeType === 'number' ? nodeType : null;
      } catch (_) {
        return null;
      }
    };

    const _isDocumentFragment = (value) =>
      _nodeTypeOf(value) === NODE_TYPE.documentFragment;
    const _isNode = (value) => _nodeTypeOf(value) !== null;

    function _executeHooks(hookList, currentNode, data) {
      if (hookList.length === 0) return;
      arrayForEach(hookList, (hook) => {
        hook.call(DOMPurify, currentNode, data, CONFIG);
      });
    }

    const _isMalformedElement = (currentNode, tagName) => {
      const isVoid = Boolean(VOID_ELEMENTS[tagName]);
      const literal = Boolean(LITERAL_TEXT_ELEMENTS[tagName]);
      if (!isVoid && !literal && !ESCAPABLE_TEXT_ELEMENTS[tagName]) return false;
      if (_readNamespaceURI(currentNode) !== HTML_NAMESPACE) return false;
      if (isVoid) return currentNode.hasChildNodes();
      if (_isNode(currentNode.firstElementChild)) return true;
      return (
        literal &&
        typeof currentNode.textContent === 'string' &&
        regExpTest(EXPRESSIONS.ELEMENT_MARKUP_PROBE, currentNode.textContent)
      );
    };

    const _isUnsafeNode = (currentNode, tagName, nodeType, root) => {
      if (
        SAFE_FOR_XML &&
        nodeType === NODE_TYPE.element &&
        !(tagName === 'body' && getParentNode(currentNode) === root) &&
        currentNode.hasChildNodes() &&
        !_isNode(currentNode.firstElementChild) &&
        regExpTest(EXPRESSIONS.ELEMENT_MARKUP_PROBE, currentNode.textContent) &&
        regExpTest(EXPRESSIONS.ELEMENT_MARKUP_PROBE, currentNode.innerHTML)
      ) {
        return true;
      }
      if (
        SAFE_FOR_XML &&
        nodeType === NODE_TYPE.element &&
        _isMalformedElement(currentNode, tagName)
      ) {
        return true;
      }
      if (nodeType === NODE_TYPE.processingInstruction) return true;
      if (
        SAFE_FOR_XML &&
        nodeType === NODE_TYPE.comment &&
        regExpTest(EXPRESSIONS.COMMENT_UNSAFE, currentNode.data)
      ) {
        return true;
      }
      return false;
    };

    const _matchesNameCheck = (check, name, ...args) => {
      if (check instanceof RegExp) return regExpTest(check, name);
      if (check instanceof Function) return Boolean(check(name, ...args));
      return false;
    };

    const _sanitizeDisallowedNode = (currentNode, tagName, root) => {
      if (
        !FORBID_TAGS[tagName] &&
        _isBasicCustomElement(tagName) &&
        _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, tagName)
      ) {
        return false;
      }
      if (
        KEEP_CONTENT &&
        !FORBID_CONTENTS[tagName] &&
        !FORBID_CONTENTS[stringToLowerCase(tagName)]
      ) {
        const parentNode = getParentNode(currentNode);
        const childNodes = getChildNodes(currentNode);
        if (childNodes && parentNode && currentNode !== root) {
          for (let i = childNodes.length - 1; i >= 0; --i) {
            parentNode.insertBefore(childNodes[i], getNextSibling(currentNode));
          }
        }
      }
      _forceRemove(currentNode);
      return true;
    };

    const _forkSharedAllowlist = (hookList, set, defaultSet, setConfigSet) => {
      if (hookList.length === 0) return set;
      return set === defaultSet || set === setConfigSet ? cloneSet(set) : set;
    };

    const _handleHookDetachedNode = (currentNode, root) => {
      if (currentNode === root || getParentNode(currentNode) !== null) return false;
      if (IN_PLACE) inPlaceTree.neutralizeSubtree(currentNode);
      inPlaceTree.unmarkVisited(currentNode);
      return true;
    };

    const _sanitizeElements = (currentNode, root) => {
      inPlaceTree.markVisited(currentNode);
      _executeHooks(hooks.beforeSanitizeElements, currentNode, null);
      if (_handleHookDetachedNode(currentNode, root)) return true;
      if (_isClobbered(currentNode)) {
        _forceRemove(currentNode);
        return true;
      }

      const tagName = transformCaseFunc(_readNodeName(currentNode));
      const nodeType = _readNodeType(currentNode);

      ALLOWED_TAGS = _forkSharedAllowlist(
        hooks.uponSanitizeElement,
        ALLOWED_TAGS,
        DEFAULT_ALLOWED_TAGS,
        SET_CONFIG_ALLOWED_TAGS
      );
      _executeHooks(hooks.uponSanitizeElement, currentNode, {
        tagName,
        allowedTags: ALLOWED_TAGS,
      });
      if (_handleHookDetachedNode(currentNode, root)) return true;

      if (_isUnsafeNode(currentNode, tagName, nodeType, root)) {
        _forceRemove(currentNode);
        return true;
      }

      if (
        (FORBID_TAGS[tagName] ||
          (!ALLOWED_TAGS[tagName] && !(extraTagCheck && extraTagCheck(tagName)))) &&
        _sanitizeDisallowedNode(currentNode, tagName, root)
      ) {
        return true;
      }

      if (nodeType === NODE_TYPE.element && !_checkValidNamespace(currentNode)) {
        _forceRemove(currentNode);
        return true;
      }

      if (
        (tagName === 'noscript' ||
          tagName === 'noembed' ||
          tagName === 'noframes') &&
        regExpTest(EXPRESSIONS.FALLBACK_TAG_CLOSE, currentNode.innerHTML)
      ) {
        _forceRemove(currentNode);
        return true;
      }

      if (SAFE_FOR_TEMPLATES && nodeType === NODE_TYPE.text) {
        const text = currentNode.textContent;
        const content = _stripTemplateExpressions(text);
        if (text !== content) {
          arrayPush(DOMPurify.removed, { element: currentNode.cloneNode() });
          currentNode.textContent = content;
        }
      }

      _executeHooks(hooks.afterSanitizeElements, currentNode, null);
      return _handleHookDetachedNode(currentNode, root);
    };

    const _isValidAttribute = (lcTag, lcName, value) => {
      if (FORBID_ATTR[lcName]) return false;
      if (_isPatchLinkageAttribute(lcName, lcTag)) return false;
      if (
        SANITIZE_DOM &&
        (lcName === 'id' || lcName === 'name') &&
        (value in document || value in formElement)
      ) {
        return false;
      }
      if (ALLOW_DATA_ATTR && regExpTest(DATA_ATTR, lcName)) return true;
      if (ALLOW_ARIA_ATTR && regExpTest(ARIA_ATTR, lcName)) return true;

      const nameIsPermitted =
        ALLOWED_ATTR[lcName] || (extraAttrCheck && extraAttrCheck(lcName, lcTag));

      if (!nameIsPermitted) {
        return (
          (_isBasicCustomElement(lcTag) &&
            _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, lcTag) &&
            _matchesNameCheck(
              CUSTOM_ELEMENT_HANDLING.attributeNameCheck,
              lcName,
              lcTag
            )) ||
          (lcName === 'is' &&
            CUSTOM_ELEMENT_HANDLING.allowCustomizedBuiltInElements &&
            _matchesNameCheck(CUSTOM_ELEMENT_HANDLING.tagNameCheck, value))
        );
      }

      if (URI_SAFE_ATTRIBUTES[lcName]) return true;
      const compactValue = stringReplace(value, ATTR_WHITESPACE, '');
      if (regExpTest(IS_ALLOWED_URI, compactValue)) return true;
      if (
        (lcName === 'src' || lcName === 'xlink:href' || lcName === 'href') &&
        lcTag !== 'script' &&
        stringIndexOf(value, 'data:') === 0 &&
        DATA_URI_TAGS[lcTag]
      ) {
        return true;
      }
      if (ALLOW_UNKNOWN_PROTOCOLS && !regExpTest(IS_SCRIPT_OR_DATA, compactValue)) {
        return true;
      }
      return !value;
    };

    const RESERVED_CUSTOM_ELEMENT_NAMES = addToSet({}, [
      'annotation-xml', 'color-profile', 'font-face', 'font-face-format',
      'font-face-name', 'font-face-src', 'font-face-uri', 'missing-glyph',
    ]);

    const _isBasicCustomElement = (tagName) =>
      !RESERVED_CUSTOM_ELEMENT_NAMES[stringToLowerCase(tagName)] &&
      regExpTest(CUSTOM_ELEMENT, tagName);

    const _applyTrustedTypesToAttribute = (lcTag, lcName, namespaceURI, value) => {
      if (
        trustedTypesPolicy &&
        typeof trustedTypes === 'object' &&
        typeof trustedTypes.getAttributeType === 'function' &&
        !namespaceURI
      ) {
        switch (trustedTypes.getAttributeType(lcTag, lcName)) {
          case 'TrustedHTML':
            return _createTrustedHTML(value);
          case 'TrustedScriptURL':
            return _createTrustedScriptURL(value);
          default:
            break;
        }
      }
      return value;
    };

    const _setAttributeValue = (currentNode, name, namespaceURI, value) => {
      try {
        if (namespaceURI) {
          currentNode.setAttributeNS(namespaceURI, name, value);
        } else {
          currentNode.setAttribute(name, value);
        }
        if (_isClobbered(currentNode)) {
          _forceRemove(currentNode);
          return false;
        }
        return true;
      } catch (_) {
        _removeAttribute(name, currentNode);
        return false;
      }
    };

    const _isUnsafeAttributeValue = (name, value) => {
      if (SAFE_FOR_XML && regExpTest(EXPRESSIONS.ATTR_VALUE_BREAKOUT, value)) {
        return true;
      }
      return (
        stringToLowerCase(name) === 'attributename' &&
        stringIndexOf(value, 'href') !== -1
      );
    };

    const _sanitizeAttributes = (currentNode, root) => {
      _executeHooks(hooks.beforeSanitizeAttributes, currentNode, null);
      if (_handleHookDetachedNode(currentNode, root)) return;

      const attributes = _readAttributes(currentNode);
      if (!attributes || _isClobbered(currentNode)) return;

      ALLOWED_ATTR = _forkSharedAllowlist(
        hooks.uponSanitizeAttribute,
        ALLOWED_ATTR,
        DEFAULT_ALLOWED_ATTR,
        SET_CONFIG_ALLOWED_ATTR
      );

      const hookEvent = {
        attrName: '',
        attrValue: '',
        keepAttr: true,
        allowedAttributes: ALLOWED_ATTR,
        forceKeepAttr: undefined,
      };
      let l = attributes.length;
      const lcTag = transformCaseFunc(_readNodeName(currentNode));

      while (l--) {
        const attr = attributes[l];
        if (!attr) continue;
        const { name, namespaceURI, value: attrValue } = attr;
        const lcName = transformCaseFunc(name);
        const initValue = attrValue;
        let value = name === 'value' ? initValue : stringTrim(initValue);
        let recreatedNamedProp = false;

        hookEvent.attrName = lcName;
        hookEvent.attrValue = value;
        hookEvent.keepAttr = true;
        hookEvent.forceKeepAttr = undefined;
        _executeHooks(hooks.uponSanitizeAttribute, currentNode, hookEvent);
        value = hookEvent.attrValue;

        if (
          SANITIZE_NAMED_PROPS &&
          (lcName === 'id' || lcName === 'name') &&
          stringIndexOf(value, SANITIZE_NAMED_PROPS_PREFIX) !== 0
        ) {
          _removeAttribute(name, currentNode, attr);
          value = SANITIZE_NAMED_PROPS_PREFIX + value;
          recreatedNamedProp = true;
        }

        if (_isUnsafeAttributeValue(name, value)) {
          _removeAttribute(name, currentNode, attr);
          continue;
        }
        if (hookEvent.forceKeepAttr) continue;
        if (!hookEvent.keepAttr) {
          _removeAttribute(name, currentNode, attr);
          continue;
        }
        if (
          !ALLOW_SELF_CLOSE_IN_ATTR &&
          regExpTest(EXPRESSIONS.SELF_CLOSING_TAG, value)
        ) {
          _removeAttribute(name, currentNode, attr);
          continue;
        }
        if (SAFE_FOR_TEMPLATES) {
          value = _stripTemplateExpressions(value);
        }
        if (!_isValidAttribute(lcTag, lcName, value)) {
          _removeAttribute(name, currentNode, attr);
          continue;
        }
        value = _applyTrustedTypesToAttribute(lcTag, lcName, namespaceURI, value);
        if (value !== initValue) {
          const cleanWrite = _setAttributeValue(currentNode, name, namespaceURI, value);
          if (cleanWrite && recreatedNamedProp) {
            arrayPop(DOMPurify.removed);
          }
        }
      }

      _executeHooks(hooks.afterSanitizeAttributes, currentNode, null);
      _handleHookDetachedNode(currentNode, root);
    };

    const _sanitizeNode = (node, root) => {
      _sanitizeElements(node, root);
      _sanitizeAttributes(node, root);
      if (_isDocumentFragment(node.content)) {
        _sanitizeShadowDOM(node.content);
      }
    };

    const _sanitizeMirrorCopies = (root) => {
      if (!ALLOWED_TAGS.selectedcontent && !extraTagCheck) return;
      const mirrors = root.querySelectorAll?.('selectedcontent');
      if (!mirrors || mirrors.length === 0) return;
      arrayForEach(arraySlice(mirrors), (mirror) => {
        const iterator = _createNodeIterator(mirror);
        let node = iterator.nextNode();
        while ((node = iterator.nextNode())) {
          _sanitizeNode(node, mirror);
        }
      });
    };

    const _isSanitizedShadowRoot = (shadowRoot) =>
      SANITIZED_SHADOW_ROOTS !== null && setHas(SANITIZED_SHADOW_ROOTS, shadowRoot);

    const _sanitizeShadowDOM = (fragment) => {
      if (SANITIZED_SHADOW_ROOTS) setAdd(SANITIZED_SHADOW_ROOTS, fragment);
      let shadowNode = null;
      const shadowIterator = _createNodeIterator(fragment);
      _executeHooks(hooks.beforeSanitizeShadowDOM, fragment, null);

      while ((shadowNode = shadowIterator.nextNode())) {
        _executeHooks(hooks.uponSanitizeShadowNode, shadowNode, null);
        _sanitizeNode(shadowNode, fragment);
        if (_readNodeType(shadowNode) === NODE_TYPE.element) {
          const innerSr = getShadowRoot(shadowNode);
          if (_isDocumentFragment(innerSr) && !_isSanitizedShadowRoot(innerSr)) {
            _sanitizeAttachedShadowRoots(innerSr);
            _sanitizeShadowDOM(innerSr);
          }
        }
      }

      _sanitizeMirrorCopies(fragment);
      if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(fragment);
      _executeHooks(hooks.afterSanitizeShadowDOM, fragment, null);
    };

    const _sanitizeAttachedShadowRoots = (root) => {
      const stack = [{ node: root, shadow: null }];
      while (stack.length > 0) {
        const item = stack.pop();
        if (item.shadow) {
          if (!_isSanitizedShadowRoot(item.shadow)) {
            _sanitizeShadowDOM(item.shadow);
          }
          continue;
        }
        const node = item.node;
        const nodeType = _readNodeType(node);
        const isElement = nodeType === NODE_TYPE.element;
        const childNodes = getChildNodes(node);
        if (childNodes) {
          for (let i = childNodes.length - 1; i >= 0; --i) {
            stack.push({ node: childNodes[i], shadow: null });
          }
        }
        if (isElement) {
          const rootName = getNodeName ? getNodeName(node) : null;
          if (typeof rootName === 'string' && transformCaseFunc(rootName) === 'template') {
            const content = node.content;
            if (_isDocumentFragment(content)) {
              stack.push({ node: content, shadow: null });
            }
          }
          const sr = getShadowRoot(node);
          if (_isDocumentFragment(sr)) {
            stack.push({ node: null, shadow: sr }, { node: sr, shadow: null });
          }
        }
      }
    };

    const _sanitize = (dirty, cfg = {}) => {
      let body = null;
      let importedNode = null;
      let currentNode = null;
      let returnNode = null;

      if (!dirty) dirty = '';
      if (typeof dirty !== 'string' && !_isNode(dirty)) {
        dirty = stringifyValue(dirty);
        if (typeof dirty !== 'string') {
          throw typeErrorCreate('dirty is not a string, aborting');
        }
      }
      if (!DOMPurify.isSupported) return dirty;

      if (SET_CONFIG) {
        ALLOWED_TAGS = SET_CONFIG_ALLOWED_TAGS;
        ALLOWED_ATTR = SET_CONFIG_ALLOWED_ATTR;
      } else {
        _parseConfig(cfg);
      }

      ACTIVE_CONFIG = CONFIG;
      DOMPurify.removed = [];

      const inPlace = IN_PLACE && typeof dirty !== 'string' && _isNode(dirty);
      let inPlaceNodes = [];
      const outerTracking = inPlaceTree.saveTracking();
      SANITIZED_SHADOW_ROOTS = _isNode(dirty) ? setCreate() : null;

      if (inPlace) {
        inPlaceTree.neutralizePatchLinkage(dirty);
        inPlaceNodes = inPlaceTree.collectLiveNodes(dirty);
        const nn = _readNodeName(dirty);
        if (typeof nn === 'string') {
          const tagName = transformCaseFunc(nn);
          if (!ALLOWED_TAGS[tagName] || FORBID_TAGS[tagName]) {
            inPlaceTree.failClosed(dirty, inPlaceNodes);
            throw typeErrorCreate('root node is forbidden and cannot be sanitized in-place');
          }
        }
        if (_isClobbered(dirty)) {
          inPlaceTree.failClosed(dirty, inPlaceNodes);
          throw typeErrorCreate('root node is clobbered and cannot be sanitized in-place');
        }
        inPlaceTree.startTracking();
      } else if (_isNode(dirty)) {
        body = _initDocument('<!---->');
        const scratchDocument = body.ownerDocument;
        importedNode = scratchDocument.importNode(dirty, true);
        const isHtmlElement =
          importedNode.nodeType === NODE_TYPE.element &&
          _readNamespaceURI(importedNode) === HTML_NAMESPACE;
        if (isHtmlElement && scratchDocument.body && importedNode.nodeName === 'BODY') {
          scratchDocument.documentElement.replaceChild(importedNode, scratchDocument.body);
          body = importedNode;
        } else if (isHtmlElement && importedNode.nodeName === 'HTML') {
          scratchDocument.replaceChild(importedNode, scratchDocument.documentElement);
          body = importedNode;
        } else {
          body.appendChild(importedNode);
        }
        _sanitizeAttachedShadowRoots(body);
      } else {
        if (
          !RETURN_DOM &&
          !SAFE_FOR_TEMPLATES &&
          !WHOLE_DOCUMENT &&
          dirty.indexOf('<') === -1
        ) {
          return _signOutput(dirty);
        }
        body = _initDocument(dirty);
        if (!body) {
          return RETURN_DOM ? null : RETURN_TRUSTED_TYPE ? emptyHTML : '';
        }
      }

      const walkRoot = inPlace ? dirty : body;
      let mirrorObserver = null;

      try {
        if (inPlace) {
          mirrorObserver = inPlaceTree.observeMirrorTargets(inPlaceNodes);
          _sanitizeAttachedShadowRoots(dirty);
        }
        const nodeIterator = _createNodeIterator(walkRoot);
        while ((currentNode = nodeIterator.nextNode())) {
          _sanitizeNode(currentNode, walkRoot);
        }
        if (inPlace) {
          inPlaceTree.sanitizeUnvisitedNodes(dirty, inPlaceNodes);
        } else {
          _sanitizeMirrorCopies(body);
        }
      } catch (error) {
        if (inPlace) inPlaceTree.failClosed(dirty, inPlaceNodes);
        throw error;
      } finally {
        if (mirrorObserver) inPlaceTree.neutralizeMirrorCopies(mirrorObserver);
        inPlaceTree.restoreTracking(outerTracking);
      }

      if (inPlace) {
        if (inPlaceTree.neutralizeDiscarded(dirty, inPlaceNodes)) {
          throw typeErrorCreate('node selected for removal could not be safely returned');
        }
        if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions(dirty);
        return dirty;
      }

      if (RETURN_DOM) {
        if (SAFE_FOR_TEMPLATES) _scrubTemplateExpressions(body);
        if (RETURN_DOM_FRAGMENT) {
          returnNode = createDocumentFragment.call(body.ownerDocument);
          while (body.firstChild) returnNode.appendChild(body.firstChild);
        } else {
          returnNode = body;
        }
        if (ALLOWED_ATTR.shadowroot || ALLOWED_ATTR.shadowrootmode) {
          returnNode = importNode.call(originalDocument, returnNode, true);
        }
        return returnNode;
      }

      if (SAFE_FOR_TEMPLATES) _scrubOwnCharacterData(body);

      let serializedHTML = WHOLE_DOCUMENT ? body.outerHTML : body.innerHTML;
      if (
        WHOLE_DOCUMENT &&
        ALLOWED_TAGS['!doctype'] &&
        body.ownerDocument &&
        body.ownerDocument.doctype &&
        body.ownerDocument.doctype.name &&
        regExpTest(EXPRESSIONS.DOCTYPE_NAME, body.ownerDocument.doctype.name)
      ) {
        serializedHTML =
          '<!DOCTYPE ' + body.ownerDocument.doctype.name + '>\n' + serializedHTML;
      }
      return _signOutput(serializedHTML);
    };

    DOMPurify.sanitize = function (dirty, cfg = {}) {
      const outerConfig = ACTIVE_CONFIG;
      const outerTags = ALLOWED_TAGS;
      const outerAttr = ALLOWED_ATTR;
      const outerRemoved = DOMPurify.removed;
      const outerShadowRoots = SANITIZED_SHADOW_ROOTS;
      ACTIVE_CONFIG = null;
      try {
        return _sanitize(dirty, cfg);
      } finally {
        ACTIVE_CONFIG = outerConfig;
        SANITIZED_SHADOW_ROOTS = outerShadowRoots;
        if (outerConfig) {
          if (!SET_CONFIG) _parseConfig(outerConfig);
          ALLOWED_TAGS = outerTags;
          ALLOWED_ATTR = outerAttr;
          DOMPurify.removed = outerRemoved;
        }
      }
    };

    DOMPurify.setConfig = function (cfg = {}) {
      _parseConfig(cfg);
      SET_CONFIG = true;
      SET_CONFIG_ALLOWED_TAGS = ALLOWED_TAGS;
      SET_CONFIG_ALLOWED_ATTR = ALLOWED_ATTR;
    };

    DOMPurify.clearConfig = function () {
      CONFIG = null;
      SET_CONFIG = false;
      SET_CONFIG_ALLOWED_TAGS = null;
      SET_CONFIG_ALLOWED_ATTR = null;
      trustedTypesPolicy = defaultTrustedTypesPolicy;
      emptyHTML = '';
    };

    DOMPurify.isValidAttribute = function (tag, attr, value) {
      if (!CONFIG) _parseConfig({});
      const lcTag = transformCaseFunc(tag);
      const lcName = transformCaseFunc(attr);
      if (
        typeof value === 'string' &&
        (_isUnsafeAttributeValue(attr, value) ||
          (!ALLOW_SELF_CLOSE_IN_ATTR &&
            regExpTest(EXPRESSIONS.SELF_CLOSING_TAG, value)))
      ) {
        return false;
      }
      return _isValidAttribute(lcTag, lcName, value);
    };

    DOMPurify.addHook = function (entryPoint, hookFunction) {
      if (typeof hookFunction !== 'function') return;
      if (!objectHasOwnProperty(hooks, entryPoint)) return;
      arrayPush(hooks[entryPoint], hookFunction);
    };

    DOMPurify.removeHook = function (entryPoint, hookFunction) {
      if (!objectHasOwnProperty(hooks, entryPoint)) return undefined;
      if (hookFunction !== undefined) {
        const index = arrayLastIndexOf(hooks[entryPoint], hookFunction);
        return index === -1 ? undefined : arraySplice(hooks[entryPoint], index, 1)[0];
      }
      return arrayPop(hooks[entryPoint]);
    };

    DOMPurify.removeHooks = function (entryPoint) {
      if (!objectHasOwnProperty(hooks, entryPoint)) return;
      hooks[entryPoint] = [];
    };

    DOMPurify.removeAllHooks = function () {
      hooks = _createHooksMap();
    };

    return DOMPurify;
  }

  return createDOMPurify();
});
