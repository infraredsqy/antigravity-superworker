var SuperworkerUI = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	//#region \0rolldown/runtime.js
	var __create = Object.create;
	var __defProp = Object.defineProperty;
	var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
	var __getOwnPropNames = Object.getOwnPropertyNames;
	var __getProtoOf = Object.getPrototypeOf;
	var __hasOwnProp = Object.prototype.hasOwnProperty;
	var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
	var __copyProps = (to, from, except, desc) => {
		if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
			key = keys[i];
			if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
				get: ((k) => from[k]).bind(null, key),
				enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
			});
		}
		return to;
	};
	var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
		value: mod,
		enumerable: true
	}) : target, mod));
	//#endregion
	//#region node_modules/.pnpm/react@19.3.1/node_modules/react/cjs/react.production.js
	var require_react_production = __commonJSMin(((exports) => {
		var REACT_ELEMENT_TYPE = Symbol.for("react.transitional.element");
		var REACT_PORTAL_TYPE = Symbol.for("react.portal");
		var REACT_FRAGMENT_TYPE = Symbol.for("react.fragment");
		var REACT_STRICT_MODE_TYPE = Symbol.for("react.strict_mode");
		var REACT_PROFILER_TYPE = Symbol.for("react.profiler");
		var REACT_CONSUMER_TYPE = Symbol.for("react.consumer");
		var REACT_CONTEXT_TYPE = Symbol.for("react.context");
		var REACT_FORWARD_REF_TYPE = Symbol.for("react.forward_ref");
		var REACT_SUSPENSE_TYPE = Symbol.for("react.suspense");
		var REACT_MEMO_TYPE = Symbol.for("react.memo");
		var REACT_LAZY_TYPE = Symbol.for("react.lazy");
		var REACT_ACTIVITY_TYPE = Symbol.for("react.activity");
		var REACT_VIEW_TRANSITION_TYPE = Symbol.for("react.view_transition");
		var MAYBE_ITERATOR_SYMBOL = Symbol.iterator;
		function getIteratorFn(maybeIterable) {
			if (null === maybeIterable || "object" !== typeof maybeIterable) return null;
			maybeIterable = MAYBE_ITERATOR_SYMBOL && maybeIterable[MAYBE_ITERATOR_SYMBOL] || maybeIterable["@@iterator"];
			return "function" === typeof maybeIterable ? maybeIterable : null;
		}
		var ReactNoopUpdateQueue = {
			isMounted: function() {
				return !1;
			},
			enqueueForceUpdate: function() {},
			enqueueReplaceState: function() {},
			enqueueSetState: function() {}
		};
		var assign = Object.assign;
		var emptyObject = {};
		function Component(props, context, updater) {
			this.props = props;
			this.context = context;
			this.refs = emptyObject;
			this.updater = updater || ReactNoopUpdateQueue;
		}
		Component.prototype.isReactComponent = {};
		Component.prototype.setState = function(partialState, callback) {
			if ("object" !== typeof partialState && "function" !== typeof partialState && null != partialState) throw Error("takes an object of state variables to update or a function which returns an object of state variables.");
			this.updater.enqueueSetState(this, partialState, callback, "setState");
		};
		Component.prototype.forceUpdate = function(callback) {
			this.updater.enqueueForceUpdate(this, callback, "forceUpdate");
		};
		function ComponentDummy() {}
		ComponentDummy.prototype = Component.prototype;
		function PureComponent(props, context, updater) {
			this.props = props;
			this.context = context;
			this.refs = emptyObject;
			this.updater = updater || ReactNoopUpdateQueue;
		}
		var pureComponentPrototype = PureComponent.prototype = new ComponentDummy();
		pureComponentPrototype.constructor = PureComponent;
		assign(pureComponentPrototype, Component.prototype);
		pureComponentPrototype.isPureReactComponent = !0;
		var isArrayImpl = Array.isArray;
		function noop() {}
		var ReactSharedInternals = {
			H: null,
			A: null,
			T: null,
			S: null
		};
		var hasOwnProperty = Object.prototype.hasOwnProperty;
		function ReactElement(type, key, props) {
			var refProp = props.ref;
			return {
				$$typeof: REACT_ELEMENT_TYPE,
				type,
				key,
				ref: void 0 !== refProp ? refProp : null,
				props
			};
		}
		function cloneAndReplaceKey(oldElement, newKey) {
			return ReactElement(oldElement.type, newKey, oldElement.props);
		}
		function isValidElement(object) {
			return "object" === typeof object && null !== object && object.$$typeof === REACT_ELEMENT_TYPE;
		}
		function escape(key) {
			var escaperLookup = {
				"=": "=0",
				":": "=2"
			};
			return "$" + key.replace(/[=:]/g, function(match) {
				return escaperLookup[match];
			});
		}
		var userProvidedKeyEscapeRegex = /\/+/g;
		function getElementKey(element, index) {
			return "object" === typeof element && null !== element && null != element.key ? escape("" + element.key) : index.toString(36);
		}
		function resolveThenable(thenable) {
			switch (thenable.status) {
				case "fulfilled": return thenable.value;
				case "rejected": throw thenable.reason;
				default: switch ("string" === typeof thenable.status ? thenable.then(noop, noop) : (thenable.status = "pending", thenable.then(function(fulfilledValue) {
					"pending" === thenable.status && (thenable.status = "fulfilled", thenable.value = fulfilledValue);
				}, function(error) {
					"pending" === thenable.status && (thenable.status = "rejected", thenable.reason = error);
				})), thenable.status) {
					case "fulfilled": return thenable.value;
					case "rejected": throw thenable.reason;
				}
			}
			throw thenable;
		}
		function mapIntoArray(children, array, escapedPrefix, nameSoFar, callback) {
			var type = typeof children;
			if ("undefined" === type || "boolean" === type) children = null;
			var invokeCallback = !1;
			if (null === children) invokeCallback = !0;
			else switch (type) {
				case "bigint":
				case "string":
				case "number":
					invokeCallback = !0;
					break;
				case "object": switch (children.$$typeof) {
					case REACT_ELEMENT_TYPE:
					case REACT_PORTAL_TYPE:
						invokeCallback = !0;
						break;
					case REACT_LAZY_TYPE: return invokeCallback = children._init, mapIntoArray(invokeCallback(children._payload), array, escapedPrefix, nameSoFar, callback);
				}
			}
			if (invokeCallback) return callback = callback(children), invokeCallback = "" === nameSoFar ? "." + getElementKey(children, 0) : nameSoFar, isArrayImpl(callback) ? (escapedPrefix = "", null != invokeCallback && (escapedPrefix = invokeCallback.replace(userProvidedKeyEscapeRegex, "$&/") + "/"), mapIntoArray(callback, array, escapedPrefix, "", function(c) {
				return c;
			})) : null != callback && (isValidElement(callback) && (callback = cloneAndReplaceKey(callback, escapedPrefix + (null == callback.key || children && children.key === callback.key ? "" : ("" + callback.key).replace(userProvidedKeyEscapeRegex, "$&/") + "/") + invokeCallback)), array.push(callback)), 1;
			invokeCallback = 0;
			var nextNamePrefix = "" === nameSoFar ? "." : nameSoFar + ":";
			if (isArrayImpl(children)) for (var i = 0; i < children.length; i++) nameSoFar = children[i], type = nextNamePrefix + getElementKey(nameSoFar, i), invokeCallback += mapIntoArray(nameSoFar, array, escapedPrefix, type, callback);
			else if (i = getIteratorFn(children), "function" === typeof i) for (children = i.call(children), i = 0; !(nameSoFar = children.next()).done;) nameSoFar = nameSoFar.value, type = nextNamePrefix + getElementKey(nameSoFar, i++), invokeCallback += mapIntoArray(nameSoFar, array, escapedPrefix, type, callback);
			else if ("object" === type) {
				if ("function" === typeof children.then) return mapIntoArray(resolveThenable(children), array, escapedPrefix, nameSoFar, callback);
				array = String(children);
				throw Error("Objects are not valid as a React child (found: " + ("[object Object]" === array ? "object with keys {" + Object.keys(children).join(", ") + "}" : array) + "). If you meant to render a collection of children, use an array instead.");
			}
			return invokeCallback;
		}
		function mapChildren(children, func, context) {
			if (null == children) return children;
			var result = [], count = 0;
			mapIntoArray(children, result, "", "", function(child) {
				return func.call(context, child, count++);
			});
			return result;
		}
		function lazyInitializer(payload) {
			if (-1 === payload._status) {
				var ctor = payload._result, thenable = ctor();
				thenable.then(function(moduleObject) {
					if (0 === payload._status || -1 === payload._status) payload._status = 1, payload._result = moduleObject, void 0 === thenable.status && (thenable.status = "fulfilled", thenable.value = moduleObject);
				}, function(error) {
					if (0 === payload._status || -1 === payload._status) payload._status = 2, payload._result = error, void 0 === thenable.status && (thenable.status = "rejected", thenable.reason = error);
				});
				-1 === payload._status && (payload._status = 0, payload._result = thenable);
			}
			if (1 === payload._status) return payload._result.default;
			throw payload._result;
		}
		var reportGlobalError = "function" === typeof reportError ? reportError : function(error) {
			if ("object" === typeof window && "function" === typeof window.ErrorEvent) {
				var event = new window.ErrorEvent("error", {
					bubbles: !0,
					cancelable: !0,
					message: "object" === typeof error && null !== error && "string" === typeof error.message ? String(error.message) : String(error),
					error
				});
				if (!window.dispatchEvent(event)) return;
			} else if ("object" === typeof process && "function" === typeof process.emit) {
				process.emit("uncaughtException", error);
				return;
			}
			console.error(error);
		};
		function startTransition(scope) {
			var prevTransition = ReactSharedInternals.T, currentTransition = {};
			currentTransition.types = null !== prevTransition ? prevTransition.types : null;
			ReactSharedInternals.T = currentTransition;
			try {
				var returnValue = scope(), onStartTransitionFinish = ReactSharedInternals.S;
				null !== onStartTransitionFinish && onStartTransitionFinish(currentTransition, returnValue);
				"object" === typeof returnValue && null !== returnValue && "function" === typeof returnValue.then && returnValue.then(noop, reportGlobalError);
			} catch (error) {
				reportGlobalError(error);
			} finally {
				null !== prevTransition && null !== currentTransition.types && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
			}
		}
		function addTransitionType(type) {
			var transition = ReactSharedInternals.T;
			if (null !== transition) {
				var transitionTypes = transition.types;
				null === transitionTypes ? transition.types = [type] : -1 === transitionTypes.indexOf(type) && transitionTypes.push(type);
			} else startTransition(addTransitionType.bind(null, type));
		}
		var Children = {
			map: mapChildren,
			forEach: function(children, forEachFunc, forEachContext) {
				mapChildren(children, function() {
					forEachFunc.apply(this, arguments);
				}, forEachContext);
			},
			count: function(children) {
				var n = 0;
				mapChildren(children, function() {
					n++;
				});
				return n;
			},
			toArray: function(children) {
				return mapChildren(children, function(child) {
					return child;
				}) || [];
			},
			only: function(children) {
				if (!isValidElement(children)) throw Error("React.Children.only expected to receive a single React element child.");
				return children;
			}
		};
		exports.Activity = REACT_ACTIVITY_TYPE;
		exports.Children = Children;
		exports.Component = Component;
		exports.Fragment = REACT_FRAGMENT_TYPE;
		exports.Profiler = REACT_PROFILER_TYPE;
		exports.PureComponent = PureComponent;
		exports.StrictMode = REACT_STRICT_MODE_TYPE;
		exports.Suspense = REACT_SUSPENSE_TYPE;
		exports.ViewTransition = REACT_VIEW_TRANSITION_TYPE;
		exports.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = ReactSharedInternals;
		exports.__COMPILER_RUNTIME = {
			__proto__: null,
			c: function(size) {
				return ReactSharedInternals.H.useMemoCache(size);
			}
		};
		exports.addTransitionType = addTransitionType;
		exports.cache = function(fn) {
			return function() {
				return fn.apply(null, arguments);
			};
		};
		exports.cacheSignal = function() {
			return null;
		};
		exports.cloneElement = function(element, config, children) {
			if (null === element || void 0 === element) throw Error("The argument must be a React element, but you passed " + element + ".");
			var props = assign({}, element.props), key = element.key;
			if (null != config) for (propName in void 0 !== config.key && (key = "" + config.key), config) !hasOwnProperty.call(config, propName) || "key" === propName || "__self" === propName || "__source" === propName || "ref" === propName && void 0 === config.ref || (props[propName] = config[propName]);
			var propName = arguments.length - 2;
			if (1 === propName) props.children = children;
			else if (1 < propName) {
				for (var childArray = Array(propName), i = 0; i < propName; i++) childArray[i] = arguments[i + 2];
				props.children = childArray;
			}
			return ReactElement(element.type, key, props);
		};
		exports.createContext = function(defaultValue) {
			defaultValue = {
				$$typeof: REACT_CONTEXT_TYPE,
				_currentValue: defaultValue,
				_currentValue2: defaultValue,
				_threadCount: 0,
				Provider: null,
				Consumer: null
			};
			defaultValue.Provider = defaultValue;
			defaultValue.Consumer = {
				$$typeof: REACT_CONSUMER_TYPE,
				_context: defaultValue
			};
			return defaultValue;
		};
		exports.createElement = function(type, config, children) {
			var propName, props = {}, key = null;
			if (null != config) for (propName in void 0 !== config.key && (key = "" + config.key), config) hasOwnProperty.call(config, propName) && "key" !== propName && "__self" !== propName && "__source" !== propName && (props[propName] = config[propName]);
			var childrenLength = arguments.length - 2;
			if (1 === childrenLength) props.children = children;
			else if (1 < childrenLength) {
				for (var childArray = Array(childrenLength), i = 0; i < childrenLength; i++) childArray[i] = arguments[i + 2];
				props.children = childArray;
			}
			if (type && type.defaultProps) for (propName in childrenLength = type.defaultProps, childrenLength) void 0 === props[propName] && (props[propName] = childrenLength[propName]);
			return ReactElement(type, key, props);
		};
		exports.createRef = function() {
			return { current: null };
		};
		exports.forwardRef = function(render) {
			return {
				$$typeof: REACT_FORWARD_REF_TYPE,
				render
			};
		};
		exports.isValidElement = isValidElement;
		exports.lazy = function(ctor) {
			return {
				$$typeof: REACT_LAZY_TYPE,
				_payload: {
					_status: -1,
					_result: ctor
				},
				_init: lazyInitializer
			};
		};
		exports.memo = function(type, compare) {
			return {
				$$typeof: REACT_MEMO_TYPE,
				type,
				compare: void 0 === compare ? null : compare
			};
		};
		exports.startTransition = startTransition;
		exports.unstable_useCacheRefresh = function() {
			return ReactSharedInternals.H.useCacheRefresh();
		};
		exports.use = function(usable) {
			return ReactSharedInternals.H.use(usable);
		};
		exports.useActionState = function(action, initialState, permalink) {
			return ReactSharedInternals.H.useActionState(action, initialState, permalink);
		};
		exports.useCallback = function(callback, deps) {
			return ReactSharedInternals.H.useCallback(callback, deps);
		};
		exports.useContext = function(Context) {
			return ReactSharedInternals.H.useContext(Context);
		};
		exports.useDebugValue = function() {};
		exports.useDeferredValue = function(value, initialValue) {
			return ReactSharedInternals.H.useDeferredValue(value, initialValue);
		};
		exports.useEffect = function(create, deps) {
			return ReactSharedInternals.H.useEffect(create, deps);
		};
		exports.useEffectEvent = function(callback) {
			return ReactSharedInternals.H.useEffectEvent(callback);
		};
		exports.useId = function() {
			return ReactSharedInternals.H.useId();
		};
		exports.useImperativeHandle = function(ref, create, deps) {
			return ReactSharedInternals.H.useImperativeHandle(ref, create, deps);
		};
		exports.useInsertionEffect = function(create, deps) {
			return ReactSharedInternals.H.useInsertionEffect(create, deps);
		};
		exports.useLayoutEffect = function(create, deps) {
			return ReactSharedInternals.H.useLayoutEffect(create, deps);
		};
		exports.useMemo = function(create, deps) {
			return ReactSharedInternals.H.useMemo(create, deps);
		};
		exports.useOptimistic = function(passthrough, reducer) {
			return ReactSharedInternals.H.useOptimistic(passthrough, reducer);
		};
		exports.useReducer = function(reducer, initialArg, init) {
			return ReactSharedInternals.H.useReducer(reducer, initialArg, init);
		};
		exports.useRef = function(initialValue) {
			return ReactSharedInternals.H.useRef(initialValue);
		};
		exports.useState = function(initialState) {
			return ReactSharedInternals.H.useState(initialState);
		};
		exports.useSyncExternalStore = function(subscribe, getSnapshot, getServerSnapshot) {
			return ReactSharedInternals.H.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
		};
		exports.useTransition = function() {
			return ReactSharedInternals.H.useTransition();
		};
		exports.version = "19.3.1";
	}));
	//#endregion
	//#region node_modules/.pnpm/react@19.3.1/node_modules/react/index.js
	var require_react = __commonJSMin(((exports, module) => {
		module.exports = require_react_production();
	}));
	//#endregion
	//#region node_modules/.pnpm/scheduler@0.28.0/node_modules/scheduler/cjs/scheduler.production.js
	var require_scheduler_production = __commonJSMin(((exports) => {
		function push(heap, node) {
			var index = heap.length;
			heap.push(node);
			a: for (; 0 < index;) {
				var parentIndex = index - 1 >>> 1, parent = heap[parentIndex];
				if (0 < compare(parent, node)) heap[parentIndex] = node, heap[index] = parent, index = parentIndex;
				else break a;
			}
		}
		function peek(heap) {
			return 0 === heap.length ? null : heap[0];
		}
		function pop(heap) {
			if (0 === heap.length) return null;
			var first = heap[0], last = heap.pop();
			if (last !== first) {
				heap[0] = last;
				a: for (var index = 0, length = heap.length, halfLength = length >>> 1; index < halfLength;) {
					var leftIndex = 2 * (index + 1) - 1, left = heap[leftIndex], rightIndex = leftIndex + 1, right = heap[rightIndex];
					if (0 > compare(left, last)) rightIndex < length && 0 > compare(right, left) ? (heap[index] = right, heap[rightIndex] = last, index = rightIndex) : (heap[index] = left, heap[leftIndex] = last, index = leftIndex);
					else if (rightIndex < length && 0 > compare(right, last)) heap[index] = right, heap[rightIndex] = last, index = rightIndex;
					else break a;
				}
			}
			return first;
		}
		function compare(a, b) {
			var diff = a.sortIndex - b.sortIndex;
			return 0 !== diff ? diff : a.id - b.id;
		}
		exports.unstable_now = void 0;
		if ("object" === typeof performance && "function" === typeof performance.now) {
			var localPerformance = performance;
			exports.unstable_now = function() {
				return localPerformance.now();
			};
		} else {
			var localDate = Date, initialTime = localDate.now();
			exports.unstable_now = function() {
				return localDate.now() - initialTime;
			};
		}
		var taskQueue = [];
		var timerQueue = [];
		var taskIdCounter = 1;
		var currentTask = null;
		var currentPriorityLevel = 3;
		var isPerformingWork = !1;
		var isHostCallbackScheduled = !1;
		var isHostTimeoutScheduled = !1;
		var needsPaint = !1;
		var localSetTimeout = "function" === typeof setTimeout ? setTimeout : null;
		var localClearTimeout = "function" === typeof clearTimeout ? clearTimeout : null;
		var localSetImmediate = "undefined" !== typeof setImmediate ? setImmediate : null;
		function advanceTimers(currentTime) {
			for (var timer = peek(timerQueue); null !== timer;) {
				if (null === timer.callback) pop(timerQueue);
				else if (timer.startTime <= currentTime) pop(timerQueue), timer.sortIndex = timer.expirationTime, push(taskQueue, timer);
				else break;
				timer = peek(timerQueue);
			}
		}
		function handleTimeout(currentTime) {
			isHostTimeoutScheduled = !1;
			advanceTimers(currentTime);
			if (!isHostCallbackScheduled) if (null !== peek(taskQueue)) isHostCallbackScheduled = !0, isMessageLoopRunning || (isMessageLoopRunning = !0, schedulePerformWorkUntilDeadline());
			else {
				var firstTimer = peek(timerQueue);
				null !== firstTimer && requestHostTimeout(handleTimeout, firstTimer.startTime - currentTime);
			}
		}
		var isMessageLoopRunning = !1;
		var taskTimeoutID = -1;
		var frameInterval = 5;
		var startTime = -1;
		function shouldYieldToHost() {
			return needsPaint ? !0 : exports.unstable_now() - startTime < frameInterval ? !1 : !0;
		}
		function performWorkUntilDeadline() {
			needsPaint = !1;
			if (isMessageLoopRunning) {
				var currentTime = exports.unstable_now();
				startTime = currentTime;
				var hasMoreWork = !0;
				try {
					a: {
						isHostCallbackScheduled = !1;
						isHostTimeoutScheduled && (isHostTimeoutScheduled = !1, localClearTimeout(taskTimeoutID), taskTimeoutID = -1);
						isPerformingWork = !0;
						var previousPriorityLevel = currentPriorityLevel;
						try {
							b: {
								advanceTimers(currentTime);
								for (currentTask = peek(taskQueue); null !== currentTask && !(currentTask.expirationTime > currentTime && shouldYieldToHost());) {
									var callback = currentTask.callback;
									if ("function" === typeof callback) {
										currentTask.callback = null;
										currentPriorityLevel = currentTask.priorityLevel;
										var continuationCallback = callback(currentTask.expirationTime <= currentTime);
										currentTime = exports.unstable_now();
										if ("function" === typeof continuationCallback) {
											currentTask.callback = continuationCallback;
											advanceTimers(currentTime);
											hasMoreWork = !0;
											break b;
										}
										currentTask === peek(taskQueue) && pop(taskQueue);
										advanceTimers(currentTime);
									} else pop(taskQueue);
									currentTask = peek(taskQueue);
								}
								if (null !== currentTask) hasMoreWork = !0;
								else {
									var firstTimer = peek(timerQueue);
									null !== firstTimer && requestHostTimeout(handleTimeout, firstTimer.startTime - currentTime);
									hasMoreWork = !1;
								}
							}
							break a;
						} finally {
							currentTask = null, currentPriorityLevel = previousPriorityLevel, isPerformingWork = !1;
						}
						hasMoreWork = void 0;
					}
				} finally {
					hasMoreWork ? schedulePerformWorkUntilDeadline() : isMessageLoopRunning = !1;
				}
			}
		}
		var schedulePerformWorkUntilDeadline;
		if ("function" === typeof localSetImmediate) schedulePerformWorkUntilDeadline = function() {
			localSetImmediate(performWorkUntilDeadline);
		};
		else if ("undefined" !== typeof MessageChannel) {
			var channel = new MessageChannel(), port = channel.port2;
			channel.port1.onmessage = performWorkUntilDeadline;
			schedulePerformWorkUntilDeadline = function() {
				port.postMessage(null);
			};
		} else schedulePerformWorkUntilDeadline = function() {
			localSetTimeout(performWorkUntilDeadline, 0);
		};
		function requestHostTimeout(callback, ms) {
			taskTimeoutID = localSetTimeout(function() {
				callback(exports.unstable_now());
			}, ms);
		}
		exports.unstable_IdlePriority = 5;
		exports.unstable_ImmediatePriority = 1;
		exports.unstable_LowPriority = 4;
		exports.unstable_NormalPriority = 3;
		exports.unstable_Profiling = null;
		exports.unstable_UserBlockingPriority = 2;
		exports.unstable_cancelCallback = function(task) {
			task.callback = null;
		};
		exports.unstable_forceFrameRate = function(fps) {
			0 > fps || 125 < fps ? console.error("forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported") : frameInterval = 0 < fps ? Math.floor(1e3 / fps) : 5;
		};
		exports.unstable_getCurrentPriorityLevel = function() {
			return currentPriorityLevel;
		};
		exports.unstable_next = function(eventHandler) {
			switch (currentPriorityLevel) {
				case 1:
				case 2:
				case 3:
					var priorityLevel = 3;
					break;
				default: priorityLevel = currentPriorityLevel;
			}
			var previousPriorityLevel = currentPriorityLevel;
			currentPriorityLevel = priorityLevel;
			try {
				return eventHandler();
			} finally {
				currentPriorityLevel = previousPriorityLevel;
			}
		};
		exports.unstable_requestPaint = function() {
			needsPaint = !0;
		};
		exports.unstable_runWithPriority = function(priorityLevel, eventHandler) {
			switch (priorityLevel) {
				case 1:
				case 2:
				case 3:
				case 4:
				case 5: break;
				default: priorityLevel = 3;
			}
			var previousPriorityLevel = currentPriorityLevel;
			currentPriorityLevel = priorityLevel;
			try {
				return eventHandler();
			} finally {
				currentPriorityLevel = previousPriorityLevel;
			}
		};
		exports.unstable_scheduleCallback = function(priorityLevel, callback, options) {
			var currentTime = exports.unstable_now();
			"object" === typeof options && null !== options ? (options = options.delay, options = "number" === typeof options && 0 < options ? currentTime + options : currentTime) : options = currentTime;
			switch (priorityLevel) {
				case 1:
					var timeout = -1;
					break;
				case 2:
					timeout = 250;
					break;
				case 5:
					timeout = 1073741823;
					break;
				case 4:
					timeout = 1e4;
					break;
				default: timeout = 5e3;
			}
			timeout = options + timeout;
			priorityLevel = {
				id: taskIdCounter++,
				callback,
				priorityLevel,
				startTime: options,
				expirationTime: timeout,
				sortIndex: -1
			};
			options > currentTime ? (priorityLevel.sortIndex = options, push(timerQueue, priorityLevel), null === peek(taskQueue) && priorityLevel === peek(timerQueue) && (isHostTimeoutScheduled ? (localClearTimeout(taskTimeoutID), taskTimeoutID = -1) : isHostTimeoutScheduled = !0, requestHostTimeout(handleTimeout, options - currentTime))) : (priorityLevel.sortIndex = timeout, push(taskQueue, priorityLevel), isHostCallbackScheduled || isPerformingWork || (isHostCallbackScheduled = !0, isMessageLoopRunning || (isMessageLoopRunning = !0, schedulePerformWorkUntilDeadline())));
			return priorityLevel;
		};
		exports.unstable_shouldYield = shouldYieldToHost;
		exports.unstable_wrapCallback = function(callback) {
			var parentPriorityLevel = currentPriorityLevel;
			return function() {
				var previousPriorityLevel = currentPriorityLevel;
				currentPriorityLevel = parentPriorityLevel;
				try {
					return callback.apply(this, arguments);
				} finally {
					currentPriorityLevel = previousPriorityLevel;
				}
			};
		};
	}));
	//#endregion
	//#region node_modules/.pnpm/scheduler@0.28.0/node_modules/scheduler/index.js
	var require_scheduler = __commonJSMin(((exports, module) => {
		module.exports = require_scheduler_production();
	}));
	//#endregion
	//#region node_modules/.pnpm/react-dom@19.3.1_react@19.3.1/node_modules/react-dom/cjs/react-dom.production.js
	var require_react_dom_production = __commonJSMin(((exports) => {
		var React = require_react();
		function formatProdErrorMessage(code) {
			var url = "https://react.dev/errors/" + code;
			if (1 < arguments.length) {
				url += "?args[]=" + encodeURIComponent(arguments[1]);
				for (var i = 2; i < arguments.length; i++) url += "&args[]=" + encodeURIComponent(arguments[i]);
			}
			return "Minified React error #" + code + "; visit " + url + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
		}
		function noop() {}
		var Internals = {
			d: {
				f: noop,
				r: function() {
					throw Error(formatProdErrorMessage(522));
				},
				D: noop,
				C: noop,
				L: noop,
				m: noop,
				X: noop,
				S: noop,
				M: noop
			},
			p: 0,
			findDOMNode: null
		};
		var REACT_PORTAL_TYPE = Symbol.for("react.portal");
		var REACT_RECOVERABLE_TYPE = Symbol.for("react.recoverable");
		var REACT_OPTIMISTIC_KEY = Symbol.for("react.optimistic_key");
		function createPortal$1(children, containerInfo, implementation) {
			var key = 3 < arguments.length && void 0 !== arguments[3] ? arguments[3] : null;
			return {
				$$typeof: REACT_PORTAL_TYPE,
				key: null == key ? null : key === REACT_OPTIMISTIC_KEY ? REACT_OPTIMISTIC_KEY : "" + key,
				children,
				containerInfo,
				implementation
			};
		}
		var ReactSharedInternals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
		function getCrossOriginStringAs(as, input) {
			if ("font" === as) return "";
			if ("string" === typeof input) return "use-credentials" === input ? input : "";
		}
		exports.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = Internals;
		exports.browser = function(reason) {
			return {
				$$typeof: REACT_RECOVERABLE_TYPE,
				_reason: reason
			};
		};
		exports.createPortal = function(children, container) {
			var key = 2 < arguments.length && void 0 !== arguments[2] ? arguments[2] : null;
			if (!container || 1 !== container.nodeType && 9 !== container.nodeType && 11 !== container.nodeType) throw Error(formatProdErrorMessage(299));
			return createPortal$1(children, container, null, key);
		};
		exports.flushSync = function(fn) {
			var previousTransition = ReactSharedInternals.T, previousUpdatePriority = Internals.p;
			try {
				if (ReactSharedInternals.T = null, Internals.p = 2, fn) return fn();
			} finally {
				ReactSharedInternals.T = previousTransition, Internals.p = previousUpdatePriority, Internals.d.f();
			}
		};
		exports.preconnect = function(href, options) {
			"string" === typeof href && (options ? (options = options.crossOrigin, options = "string" === typeof options ? "use-credentials" === options ? options : "" : void 0) : options = null, Internals.d.C(href, options));
		};
		exports.prefetchDNS = function(href) {
			"string" === typeof href && Internals.d.D(href);
		};
		exports.preinit = function(href, options) {
			if ("string" === typeof href && options && "string" === typeof options.as) {
				var as = options.as, crossOrigin = getCrossOriginStringAs(as, options.crossOrigin), integrity = "string" === typeof options.integrity ? options.integrity : void 0, fetchPriority = "string" === typeof options.fetchPriority ? options.fetchPriority : void 0;
				"style" === as ? Internals.d.S(href, "string" === typeof options.precedence ? options.precedence : void 0, {
					crossOrigin,
					integrity,
					fetchPriority
				}) : "script" === as && Internals.d.X(href, {
					crossOrigin,
					integrity,
					fetchPriority,
					nonce: "string" === typeof options.nonce ? options.nonce : void 0
				});
			}
		};
		exports.preinitModule = function(href, options) {
			if ("string" === typeof href) if ("object" === typeof options && null !== options) {
				if (null == options.as || "script" === options.as) {
					var crossOrigin = getCrossOriginStringAs(options.as, options.crossOrigin);
					Internals.d.M(href, {
						crossOrigin,
						integrity: "string" === typeof options.integrity ? options.integrity : void 0,
						nonce: "string" === typeof options.nonce ? options.nonce : void 0,
						fetchPriority: "string" === typeof options.fetchPriority ? options.fetchPriority : void 0
					});
				}
			} else options ?? Internals.d.M(href);
		};
		exports.preload = function(href, options) {
			if ("string" === typeof href && "object" === typeof options && null !== options && "string" === typeof options.as) {
				var as = options.as, crossOrigin = getCrossOriginStringAs(as, options.crossOrigin);
				Internals.d.L(href, as, {
					crossOrigin,
					integrity: "string" === typeof options.integrity ? options.integrity : void 0,
					nonce: "string" === typeof options.nonce ? options.nonce : void 0,
					type: "string" === typeof options.type ? options.type : void 0,
					fetchPriority: "string" === typeof options.fetchPriority ? options.fetchPriority : void 0,
					referrerPolicy: "string" === typeof options.referrerPolicy ? options.referrerPolicy : void 0,
					imageSrcSet: "string" === typeof options.imageSrcSet ? options.imageSrcSet : void 0,
					imageSizes: "string" === typeof options.imageSizes ? options.imageSizes : void 0,
					media: "string" === typeof options.media ? options.media : void 0
				});
			}
		};
		exports.preloadModule = function(href, options) {
			if ("string" === typeof href) if (options) {
				var crossOrigin = getCrossOriginStringAs(options.as, options.crossOrigin);
				Internals.d.m(href, {
					as: "string" === typeof options.as && "script" !== options.as ? options.as : void 0,
					crossOrigin,
					integrity: "string" === typeof options.integrity ? options.integrity : void 0,
					nonce: "string" === typeof options.nonce ? options.nonce : void 0,
					fetchPriority: "string" === typeof options.fetchPriority ? options.fetchPriority : void 0
				});
			} else Internals.d.m(href);
		};
		exports.requestFormReset = function(form) {
			Internals.d.r(form);
		};
		exports.unstable_batchedUpdates = function(fn, a) {
			return fn(a);
		};
		exports.useFormState = function(action, initialState, permalink) {
			return ReactSharedInternals.H.useFormState(action, initialState, permalink);
		};
		exports.useFormStatus = function() {
			return ReactSharedInternals.H.useHostTransitionStatus();
		};
		exports.version = "19.3.1";
	}));
	//#endregion
	//#region node_modules/.pnpm/react-dom@19.3.1_react@19.3.1/node_modules/react-dom/index.js
	var require_react_dom = __commonJSMin(((exports, module) => {
		function checkDCE() {
			if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ === "undefined" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE !== "function") return;
			try {
				__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(checkDCE);
			} catch (err) {
				console.error(err);
			}
		}
		checkDCE();
		module.exports = require_react_dom_production();
	}));
	//#endregion
	//#region node_modules/.pnpm/react-dom@19.3.1_react@19.3.1/node_modules/react-dom/cjs/react-dom-client.production.js
	var require_react_dom_client_production = __commonJSMin(((exports) => {
		var Scheduler = require_scheduler();
		var React = require_react();
		var ReactDOM = require_react_dom();
		function formatProdErrorMessage(code) {
			var url = "https://react.dev/errors/" + code;
			if (1 < arguments.length) {
				url += "?args[]=" + encodeURIComponent(arguments[1]);
				for (var i = 2; i < arguments.length; i++) url += "&args[]=" + encodeURIComponent(arguments[i]);
			}
			return "Minified React error #" + code + "; visit " + url + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
		}
		function isValidContainer(node) {
			return !(!node || 1 !== node.nodeType && 9 !== node.nodeType && 11 !== node.nodeType);
		}
		function getNearestMountedFiber(fiber) {
			for (var node = fiber, nextNode = node; nextNode && !nextNode.alternate;) node = nextNode, 0 !== (node.flags & 4098) && (fiber = node.return), nextNode = node.return;
			for (; node.return;) node = node.return;
			return 3 === node.tag ? fiber : null;
		}
		function getSuspenseInstanceFromFiber(fiber) {
			if (13 === fiber.tag) {
				var suspenseState = fiber.memoizedState;
				null === suspenseState && (fiber = fiber.alternate, null !== fiber && (suspenseState = fiber.memoizedState));
				if (null !== suspenseState) return suspenseState.dehydrated;
			}
			return null;
		}
		function getActivityInstanceFromFiber(fiber) {
			if (31 === fiber.tag) {
				var activityState = fiber.memoizedState;
				null === activityState && (fiber = fiber.alternate, null !== fiber && (activityState = fiber.memoizedState));
				if (null !== activityState) return activityState.dehydrated;
			}
			return null;
		}
		function assertIsMounted(fiber) {
			if (getNearestMountedFiber(fiber) !== fiber) throw Error(formatProdErrorMessage(188));
		}
		function findCurrentFiberUsingSlowPath(fiber) {
			var alternate = fiber.alternate;
			if (!alternate) {
				alternate = getNearestMountedFiber(fiber);
				if (null === alternate) throw Error(formatProdErrorMessage(188));
				return alternate !== fiber ? null : fiber;
			}
			for (var a = fiber, b = alternate;;) {
				var parentA = a.return;
				if (null === parentA) break;
				var parentB = parentA.alternate;
				if (null === parentB) {
					b = parentA.return;
					if (null !== b) {
						a = b;
						continue;
					}
					break;
				}
				if (parentA.child === parentB.child) {
					for (parentB = parentA.child; parentB;) {
						if (parentB === a) return assertIsMounted(parentA), fiber;
						if (parentB === b) return assertIsMounted(parentA), alternate;
						parentB = parentB.sibling;
					}
					throw Error(formatProdErrorMessage(188));
				}
				if (a.return !== b.return) a = parentA, b = parentB;
				else {
					for (var didFindChild = !1, child$0 = parentA.child; child$0;) {
						if (child$0 === a) {
							didFindChild = !0;
							a = parentA;
							b = parentB;
							break;
						}
						if (child$0 === b) {
							didFindChild = !0;
							b = parentA;
							a = parentB;
							break;
						}
						child$0 = child$0.sibling;
					}
					if (!didFindChild) {
						for (child$0 = parentB.child; child$0;) {
							if (child$0 === a) {
								didFindChild = !0;
								a = parentB;
								b = parentA;
								break;
							}
							if (child$0 === b) {
								didFindChild = !0;
								b = parentB;
								a = parentA;
								break;
							}
							child$0 = child$0.sibling;
						}
						if (!didFindChild) throw Error(formatProdErrorMessage(189));
					}
				}
				if (a.alternate !== b) throw Error(formatProdErrorMessage(190));
			}
			if (3 !== a.tag) throw Error(formatProdErrorMessage(188));
			return a.stateNode.current === a ? fiber : alternate;
		}
		function findCurrentHostFiberImpl(node) {
			var tag = node.tag;
			if (5 === tag || 26 === tag || 27 === tag || 6 === tag) return node;
			for (node = node.child; null !== node;) {
				tag = findCurrentHostFiberImpl(node);
				if (null !== tag) return tag;
				node = node.sibling;
			}
			return null;
		}
		function traverseVisibleInstancesAndTextInstances(child, searchWithinHosts, fn, a, b, c) {
			for (; null !== child;) {
				if ((5 === child.tag || 27 === child.tag || 6 === child.tag) && fn(child, a, b, c) || (22 !== child.tag || null === child.memoizedState) && (searchWithinHosts || 5 !== child.tag && 27 !== child.tag) && traverseVisibleInstancesAndTextInstances(child.child, searchWithinHosts, fn, a, b, c)) return !0;
				child = child.sibling;
			}
			return !1;
		}
		function getFragmentParentInstanceOrContainerFiber(fiber) {
			for (fiber = fiber.return; null !== fiber;) {
				if (3 === fiber.tag || 5 === fiber.tag || 27 === fiber.tag) return fiber;
				fiber = fiber.return;
			}
			return null;
		}
		function fiberIsPortaledIntoHost(fiber) {
			var foundPortalParent = !1;
			for (fiber = fiber.return; null !== fiber;) {
				4 === fiber.tag && (foundPortalParent = !0);
				if (3 === fiber.tag || 5 === fiber.tag || 27 === fiber.tag) break;
				fiber = fiber.return;
			}
			return foundPortalParent;
		}
		function getFragmentInstanceOrTextInstanceSiblings(fiber) {
			var result = [null, null], parentHostFiber = getFragmentParentInstanceOrContainerFiber(fiber);
			if (null === parentHostFiber) return result;
			findFragmentInstanceOrTextInstanceSiblings(result, fiber, parentHostFiber.child, { foundSelf: !1 });
			return result;
		}
		function findFragmentInstanceOrTextInstanceSiblings(result, self, child, state) {
			for (; null !== child;) {
				if (child === self) state.foundSelf = !0;
				else if (5 === child.tag || 27 === child.tag || 6 === child.tag) {
					if (state.foundSelf) return result[1] = child, !0;
					result[0] = child;
				} else if ((22 !== child.tag || null === child.memoizedState) && findFragmentInstanceOrTextInstanceSiblings(result, self, child.child, state)) return !0;
				child = child.sibling;
			}
			return !1;
		}
		function getInstanceFromHostFiber(fiber) {
			switch (fiber.tag) {
				case 5:
				case 27:
				case 6: return fiber.stateNode;
				case 3: return fiber.stateNode.containerInfo;
				default: throw Error(formatProdErrorMessage(559));
			}
		}
		var searchTarget = null;
		var searchBoundary = null;
		function isFiberPrecedingCheck(child, target, boundary) {
			return child === boundary ? !0 : child === target ? (searchTarget = child, !0) : !1;
		}
		function isFiberFollowingCheck(child, target, boundary) {
			return child === boundary ? (searchBoundary = child, !1) : child === target ? (null !== searchBoundary && (searchTarget = child), !0) : !1;
		}
		function getParentForFragmentAncestors(inst) {
			if (null === inst) return null;
			do
				inst = null === inst ? null : inst.return;
			while (inst && 5 !== inst.tag && 27 !== inst.tag && 3 !== inst.tag);
			return inst ? inst : null;
		}
		function getLowestCommonAncestor(instA, instB, getParent) {
			for (var depthA = 0, tempA = instA; tempA; tempA = getParent(tempA)) depthA++;
			tempA = 0;
			for (var tempB = instB; tempB; tempB = getParent(tempB)) tempA++;
			for (; 0 < depthA - tempA;) instA = getParent(instA), depthA--;
			for (; 0 < tempA - depthA;) instB = getParent(instB), tempA--;
			for (; depthA--;) {
				if (instA === instB || null !== instB && instA === instB.alternate) return instA;
				instA = getParent(instA);
				instB = getParent(instB);
			}
			return null;
		}
		var assign = Object.assign;
		var REACT_LEGACY_ELEMENT_TYPE = Symbol.for("react.element");
		var REACT_ELEMENT_TYPE = Symbol.for("react.transitional.element");
		var REACT_PORTAL_TYPE = Symbol.for("react.portal");
		var REACT_FRAGMENT_TYPE = Symbol.for("react.fragment");
		var REACT_STRICT_MODE_TYPE = Symbol.for("react.strict_mode");
		var REACT_PROFILER_TYPE = Symbol.for("react.profiler");
		var REACT_CONSUMER_TYPE = Symbol.for("react.consumer");
		var REACT_CONTEXT_TYPE = Symbol.for("react.context");
		var REACT_FORWARD_REF_TYPE = Symbol.for("react.forward_ref");
		var REACT_SUSPENSE_TYPE = Symbol.for("react.suspense");
		var REACT_SUSPENSE_LIST_TYPE = Symbol.for("react.suspense_list");
		var REACT_MEMO_TYPE = Symbol.for("react.memo");
		var REACT_LAZY_TYPE = Symbol.for("react.lazy");
		var REACT_ACTIVITY_TYPE = Symbol.for("react.activity");
		var REACT_LEGACY_HIDDEN_TYPE = Symbol.for("react.legacy_hidden");
		var REACT_MEMO_CACHE_SENTINEL = Symbol.for("react.memo_cache_sentinel");
		var REACT_VIEW_TRANSITION_TYPE = Symbol.for("react.view_transition");
		var REACT_RECOVERABLE_TYPE = Symbol.for("react.recoverable");
		var MAYBE_ITERATOR_SYMBOL = Symbol.iterator;
		function getIteratorFn(maybeIterable) {
			if (null === maybeIterable || "object" !== typeof maybeIterable) return null;
			maybeIterable = MAYBE_ITERATOR_SYMBOL && maybeIterable[MAYBE_ITERATOR_SYMBOL] || maybeIterable["@@iterator"];
			return "function" === typeof maybeIterable ? maybeIterable : null;
		}
		var REACT_CLIENT_REFERENCE = Symbol.for("react.client.reference");
		function getComponentNameFromType(type) {
			if (null == type) return null;
			if ("function" === typeof type) return type.$$typeof === REACT_CLIENT_REFERENCE ? null : type.displayName || type.name || null;
			if ("string" === typeof type) return type;
			switch (type) {
				case REACT_FRAGMENT_TYPE: return "Fragment";
				case REACT_PROFILER_TYPE: return "Profiler";
				case REACT_STRICT_MODE_TYPE: return "StrictMode";
				case REACT_SUSPENSE_TYPE: return "Suspense";
				case REACT_SUSPENSE_LIST_TYPE: return "SuspenseList";
				case REACT_ACTIVITY_TYPE: return "Activity";
				case REACT_VIEW_TRANSITION_TYPE: return "ViewTransition";
			}
			if ("object" === typeof type) switch (type.$$typeof) {
				case REACT_PORTAL_TYPE: return "Portal";
				case REACT_CONTEXT_TYPE: return type.displayName || "Context";
				case REACT_CONSUMER_TYPE: return (type._context.displayName || "Context") + ".Consumer";
				case REACT_FORWARD_REF_TYPE:
					var innerType = type.render;
					type = type.displayName;
					type || (type = innerType.displayName || innerType.name || "", type = "" !== type ? "ForwardRef(" + type + ")" : "ForwardRef");
					return type;
				case REACT_MEMO_TYPE: return innerType = type.displayName || null, null !== innerType ? innerType : getComponentNameFromType(type.type) || "Memo";
				case REACT_LAZY_TYPE:
					innerType = type._payload;
					type = type._init;
					try {
						return getComponentNameFromType(type(innerType));
					} catch (x) {}
			}
			return null;
		}
		var isArrayImpl = Array.isArray;
		var ReactSharedInternals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
		var ReactDOMSharedInternals = ReactDOM.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
		var sharedNotPendingObject = {
			pending: !1,
			data: null,
			method: null,
			action: null
		};
		var valueStack = [];
		var index = -1;
		function createCursor(defaultValue) {
			return { current: defaultValue };
		}
		function pop(cursor) {
			0 > index || (cursor.current = valueStack[index], valueStack[index] = null, index--);
		}
		function push(cursor, value) {
			index++;
			valueStack[index] = cursor.current;
			cursor.current = value;
		}
		var contextStackCursor = createCursor(null);
		var contextFiberStackCursor = createCursor(null);
		var rootInstanceStackCursor = createCursor(null);
		var hostTransitionProviderCursor = createCursor(null);
		function pushHostContainer(fiber, nextRootInstance) {
			push(rootInstanceStackCursor, nextRootInstance);
			push(contextFiberStackCursor, fiber);
			push(contextStackCursor, null);
			switch (nextRootInstance.nodeType) {
				case 9:
				case 11:
					fiber = (fiber = nextRootInstance.documentElement) ? (fiber = fiber.namespaceURI) ? getOwnHostContext(fiber) : 0 : 0;
					break;
				default: if (fiber = nextRootInstance.tagName, nextRootInstance = nextRootInstance.namespaceURI) nextRootInstance = getOwnHostContext(nextRootInstance), fiber = getChildHostContextProd(nextRootInstance, fiber);
				else switch (fiber) {
					case "svg":
						fiber = 1;
						break;
					case "math":
						fiber = 2;
						break;
					default: fiber = 0;
				}
			}
			pop(contextStackCursor);
			push(contextStackCursor, fiber);
		}
		function popHostContainer() {
			pop(contextStackCursor);
			pop(contextFiberStackCursor);
			pop(rootInstanceStackCursor);
		}
		function pushHostContext(fiber) {
			var stateHook = fiber.memoizedState;
			null !== stateHook && (HostTransitionContext._currentValue = stateHook.memoizedState, push(hostTransitionProviderCursor, fiber));
			stateHook = contextStackCursor.current;
			var JSCompiler_inline_result = getChildHostContextProd(stateHook, fiber.type);
			stateHook !== JSCompiler_inline_result && (push(contextFiberStackCursor, fiber), push(contextStackCursor, JSCompiler_inline_result));
		}
		function popHostContext(fiber) {
			contextFiberStackCursor.current === fiber && (pop(contextStackCursor), pop(contextFiberStackCursor));
			hostTransitionProviderCursor.current === fiber && (pop(hostTransitionProviderCursor), HostTransitionContext._currentValue = sharedNotPendingObject);
		}
		var prefix;
		var suffix;
		function describeBuiltInComponentFrame(name) {
			if (void 0 === prefix) try {
				throw Error();
			} catch (x) {
				var match = x.stack.trim().match(/\n( *(at )?)/);
				prefix = match && match[1] || "";
				suffix = -1 < x.stack.indexOf("\n    at") ? " (<anonymous>)" : -1 < x.stack.indexOf("@") ? "@unknown:0:0" : "";
			}
			return "\n" + prefix + name + suffix;
		}
		var reentry = !1;
		function describeNativeComponentFrame(fn, construct) {
			if (!fn || reentry) return "";
			reentry = !0;
			var previousPrepareStackTrace = Error.prepareStackTrace;
			Error.prepareStackTrace = void 0;
			try {
				var RunInRootFrame = { DetermineComponentFrameRoot: function() {
					try {
						if (construct) {
							var Fake = function() {
								throw Error();
							};
							Object.defineProperty(Fake.prototype, "props", { set: function() {
								throw Error();
							} });
							if ("object" === typeof Reflect && Reflect.construct) {
								try {
									Reflect.construct(Fake, []);
								} catch (x) {
									var control = x;
								}
								Reflect.construct(fn, [], Fake);
							} else {
								try {
									Fake.call();
								} catch (x$1) {
									control = x$1;
								}
								Fake = !1;
								try {
									var prevProps = Object.getOwnPropertyDescriptor(fn.prototype, "props");
									Object.defineProperty(fn.prototype, "props", {
										configurable: !0,
										set: function() {
											throw Error();
										}
									});
									Fake = !0;
									new fn();
								} finally {
									Fake && (void 0 !== prevProps ? Object.defineProperty(fn.prototype, "props", prevProps) : delete fn.prototype.props);
								}
							}
						} else {
							try {
								throw Error();
							} catch (x$2) {
								control = x$2;
							}
							(Fake = fn()) && "function" === typeof Fake.catch && Fake.catch(function() {});
						}
					} catch (sample) {
						if (sample && control && "string" === typeof sample.stack) return [sample.stack, control.stack];
					}
					return [null, null];
				} };
				RunInRootFrame.DetermineComponentFrameRoot.displayName = "DetermineComponentFrameRoot";
				var namePropDescriptor = Object.getOwnPropertyDescriptor(RunInRootFrame.DetermineComponentFrameRoot, "name");
				namePropDescriptor && namePropDescriptor.configurable && Object.defineProperty(RunInRootFrame.DetermineComponentFrameRoot, "name", { value: "DetermineComponentFrameRoot" });
				var _RunInRootFrame$Deter = RunInRootFrame.DetermineComponentFrameRoot(), sampleStack = _RunInRootFrame$Deter[0], controlStack = _RunInRootFrame$Deter[1];
				if (sampleStack && controlStack) {
					var sampleLines = sampleStack.split("\n"), controlLines = controlStack.split("\n");
					for (namePropDescriptor = RunInRootFrame = 0; RunInRootFrame < sampleLines.length && !sampleLines[RunInRootFrame].includes("DetermineComponentFrameRoot");) RunInRootFrame++;
					for (; namePropDescriptor < controlLines.length && !controlLines[namePropDescriptor].includes("DetermineComponentFrameRoot");) namePropDescriptor++;
					if (RunInRootFrame === sampleLines.length || namePropDescriptor === controlLines.length) for (RunInRootFrame = sampleLines.length - 1, namePropDescriptor = controlLines.length - 1; 1 <= RunInRootFrame && 0 <= namePropDescriptor && sampleLines[RunInRootFrame] !== controlLines[namePropDescriptor];) namePropDescriptor--;
					for (; 1 <= RunInRootFrame && 0 <= namePropDescriptor; RunInRootFrame--, namePropDescriptor--) if (sampleLines[RunInRootFrame] !== controlLines[namePropDescriptor]) {
						if (1 !== RunInRootFrame || 1 !== namePropDescriptor) do
							if (RunInRootFrame--, namePropDescriptor--, 0 > namePropDescriptor || sampleLines[RunInRootFrame] !== controlLines[namePropDescriptor]) {
								var frame = "\n" + sampleLines[RunInRootFrame].replace(" at new ", " at ");
								fn.displayName && frame.includes("<anonymous>") && (frame = frame.replace("<anonymous>", fn.displayName));
								return frame;
							}
						while (1 <= RunInRootFrame && 0 <= namePropDescriptor);
						break;
					}
				}
			} finally {
				reentry = !1, Error.prepareStackTrace = previousPrepareStackTrace;
			}
			return (previousPrepareStackTrace = fn ? fn.displayName || fn.name : "") ? describeBuiltInComponentFrame(previousPrepareStackTrace) : "";
		}
		function describeFiber(fiber, childFiber) {
			switch (fiber.tag) {
				case 26:
				case 27:
				case 5: return describeBuiltInComponentFrame(fiber.type);
				case 16: return describeBuiltInComponentFrame("Lazy");
				case 13: return fiber.child !== childFiber && null !== childFiber ? describeBuiltInComponentFrame("Suspense Fallback") : describeBuiltInComponentFrame("Suspense");
				case 19: return describeBuiltInComponentFrame("SuspenseList");
				case 0:
				case 15: return describeNativeComponentFrame(fiber.type, !1);
				case 11: return describeNativeComponentFrame(fiber.type.render, !1);
				case 1: return describeNativeComponentFrame(fiber.type, !0);
				case 31: return describeBuiltInComponentFrame("Activity");
				case 30: return describeBuiltInComponentFrame("ViewTransition");
				default: return "";
			}
		}
		function getStackByFiberInDevAndProd(workInProgress) {
			try {
				var info = "", previous = null;
				do
					info += describeFiber(workInProgress, previous), previous = workInProgress, workInProgress = workInProgress.return;
				while (workInProgress);
				return info;
			} catch (x) {
				return "\nError generating stack: " + x.message + "\n" + x.stack;
			}
		}
		var hasOwnProperty = Object.prototype.hasOwnProperty;
		var scheduleCallback$3 = Scheduler.unstable_scheduleCallback;
		var cancelCallback$1 = Scheduler.unstable_cancelCallback;
		var shouldYield = Scheduler.unstable_shouldYield;
		var requestPaint = Scheduler.unstable_requestPaint;
		var now = Scheduler.unstable_now;
		var getCurrentPriorityLevel = Scheduler.unstable_getCurrentPriorityLevel;
		var ImmediatePriority = Scheduler.unstable_ImmediatePriority;
		var UserBlockingPriority = Scheduler.unstable_UserBlockingPriority;
		var NormalPriority$1 = Scheduler.unstable_NormalPriority;
		var LowPriority = Scheduler.unstable_LowPriority;
		var IdlePriority = Scheduler.unstable_IdlePriority;
		var log$1 = Scheduler.log;
		var unstable_setDisableYieldValue = Scheduler.unstable_setDisableYieldValue;
		var rendererID = null;
		var injectedHook = null;
		function setIsStrictModeForDevtools(newIsStrictMode) {
			"function" === typeof log$1 && unstable_setDisableYieldValue(newIsStrictMode);
			if (injectedHook && "function" === typeof injectedHook.setStrictMode) try {
				injectedHook.setStrictMode(rendererID, newIsStrictMode);
			} catch (err) {}
		}
		var clz32 = Math.clz32 ? Math.clz32 : clz32Fallback;
		var log = Math.log;
		var LN2 = Math.LN2;
		function clz32Fallback(x) {
			x >>>= 0;
			return 0 === x ? 32 : 31 - (log(x) / LN2 | 0) | 0;
		}
		var nextTransitionUpdateLane = 256;
		var nextTransitionDeferredLane = 262144;
		var nextRetryLane = 4194304;
		function getHighestPriorityLanes(lanes) {
			var pendingSyncLanes = lanes & 42;
			if (0 !== pendingSyncLanes) return pendingSyncLanes;
			switch (lanes & -lanes) {
				case 1: return 1;
				case 2: return 2;
				case 4: return 4;
				case 8: return 8;
				case 16: return 16;
				case 32: return 32;
				case 64: return 64;
				case 128: return 128;
				case 256:
				case 512:
				case 1024:
				case 2048:
				case 4096:
				case 8192:
				case 16384:
				case 32768:
				case 65536:
				case 131072: return lanes & -lanes;
				case 262144:
				case 524288:
				case 1048576:
				case 2097152: return lanes & 3932160;
				case 4194304:
				case 8388608:
				case 16777216:
				case 33554432: return lanes & 62914560;
				case 67108864: return 67108864;
				case 134217728: return 134217728;
				case 268435456: return 268435456;
				case 536870912: return 536870912;
				case 1073741824: return 0;
				default: return lanes;
			}
		}
		function getNextLanes(root, wipLanes, rootHasPendingCommit) {
			var pendingLanes = root.pendingLanes;
			if (0 === pendingLanes) return 0;
			var nextLanes = 0, suspendedLanes = root.suspendedLanes, pingedLanes = root.pingedLanes;
			root = root.warmLanes;
			var nonIdlePendingLanes = pendingLanes & 134217727;
			0 !== nonIdlePendingLanes ? (pendingLanes = nonIdlePendingLanes & ~suspendedLanes, 0 !== pendingLanes ? nextLanes = getHighestPriorityLanes(pendingLanes) : (pingedLanes &= nonIdlePendingLanes, 0 !== pingedLanes ? nextLanes = getHighestPriorityLanes(pingedLanes) : rootHasPendingCommit || (rootHasPendingCommit = nonIdlePendingLanes & ~root, 0 !== rootHasPendingCommit && (nextLanes = getHighestPriorityLanes(rootHasPendingCommit))))) : (nonIdlePendingLanes = pendingLanes & ~suspendedLanes, 0 !== nonIdlePendingLanes ? nextLanes = getHighestPriorityLanes(nonIdlePendingLanes) : 0 !== pingedLanes ? nextLanes = getHighestPriorityLanes(pingedLanes) : rootHasPendingCommit || (rootHasPendingCommit = pendingLanes & ~root, 0 !== rootHasPendingCommit && (nextLanes = getHighestPriorityLanes(rootHasPendingCommit))));
			return 0 === nextLanes ? 0 : 0 !== wipLanes && wipLanes !== nextLanes && 0 === (wipLanes & suspendedLanes) && (suspendedLanes = nextLanes & -nextLanes, rootHasPendingCommit = wipLanes & -wipLanes, suspendedLanes >= rootHasPendingCommit || 32 === suspendedLanes && 0 !== (rootHasPendingCommit & 4194048)) ? wipLanes : nextLanes;
		}
		function checkIfRootIsPrerendering(root, renderLanes) {
			return 0 === (root.pendingLanes & ~(root.suspendedLanes & ~root.pingedLanes) & renderLanes);
		}
		function getEntangledLanes(root, renderLanes) {
			0 !== (renderLanes & 8) && (renderLanes |= renderLanes & 32);
			var allEntangledLanes = root.entangledLanes;
			if (0 !== allEntangledLanes) for (root = root.entanglements, allEntangledLanes &= renderLanes; 0 < allEntangledLanes;) {
				var index$4 = 31 - clz32(allEntangledLanes), lane = 1 << index$4;
				renderLanes |= root[index$4];
				allEntangledLanes &= ~lane;
			}
			return renderLanes;
		}
		function computeExpirationTime(lane, currentTime) {
			switch (lane) {
				case 1:
				case 2:
				case 4:
				case 8:
				case 64: return currentTime + 250;
				case 16:
				case 32:
				case 128:
				case 256:
				case 512:
				case 1024:
				case 2048:
				case 4096:
				case 8192:
				case 16384:
				case 32768:
				case 65536:
				case 131072:
				case 262144:
				case 524288:
				case 1048576:
				case 2097152: return currentTime + 5e3;
				case 4194304:
				case 8388608:
				case 16777216:
				case 33554432: return -1;
				case 67108864:
				case 134217728:
				case 268435456:
				case 536870912:
				case 1073741824: return -1;
				default: return -1;
			}
		}
		function claimNextRetryLane() {
			var lane = nextRetryLane;
			nextRetryLane <<= 1;
			0 === (nextRetryLane & 62914560) && (nextRetryLane = 4194304);
			return lane;
		}
		function createLaneMap(initial) {
			for (var laneMap = [], i = 0; 31 > i; i++) laneMap.push(initial);
			return laneMap;
		}
		function markRootUpdated$1(root, updateLane) {
			root.pendingLanes |= updateLane;
			268435456 !== updateLane && (root.suspendedLanes = 0, root.pingedLanes = 0, root.warmLanes = 0);
		}
		function markRootFinished(root, finishedLanes, remainingLanes, spawnedLane, updatedLanes, suspendedRetryLanes) {
			var previouslyPendingLanes = root.pendingLanes;
			root.pendingLanes = remainingLanes;
			root.suspendedLanes = 0;
			root.pingedLanes = 0;
			root.warmLanes = 0;
			root.expiredLanes &= remainingLanes;
			root.entangledLanes &= remainingLanes;
			root.errorRecoveryDisabledLanes &= remainingLanes;
			root.shellSuspendCounter = 0;
			var entanglements = root.entanglements, expirationTimes = root.expirationTimes, hiddenUpdates = root.hiddenUpdates;
			for (remainingLanes = previouslyPendingLanes & ~remainingLanes; 0 < remainingLanes;) {
				var index$7 = 31 - clz32(remainingLanes), lane = 1 << index$7;
				entanglements[index$7] = 0;
				expirationTimes[index$7] = -1;
				var hiddenUpdatesForLane = hiddenUpdates[index$7];
				if (null !== hiddenUpdatesForLane) for (hiddenUpdates[index$7] = null, index$7 = 0; index$7 < hiddenUpdatesForLane.length; index$7++) {
					var update = hiddenUpdatesForLane[index$7];
					null !== update && (update.lane &= -536870913);
				}
				remainingLanes &= ~lane;
			}
			0 !== spawnedLane && markSpawnedDeferredLane(root, spawnedLane, 0);
			0 !== suspendedRetryLanes && 0 === updatedLanes && 0 !== root.tag && (root.suspendedLanes |= suspendedRetryLanes & ~(previouslyPendingLanes & ~finishedLanes));
		}
		function markSpawnedDeferredLane(root, spawnedLane, entangledLanes) {
			root.pendingLanes |= spawnedLane;
			root.suspendedLanes &= ~spawnedLane;
			var spawnedLaneIndex = 31 - clz32(spawnedLane);
			root.entangledLanes |= spawnedLane;
			root.entanglements[spawnedLaneIndex] = root.entanglements[spawnedLaneIndex] | 1073741824 | entangledLanes & 261930;
		}
		function markRootEntangled(root, entangledLanes) {
			var rootEntangledLanes = root.entangledLanes |= entangledLanes;
			for (root = root.entanglements; rootEntangledLanes;) {
				var index$8 = 31 - clz32(rootEntangledLanes), lane = 1 << index$8;
				lane & entangledLanes | root[index$8] & entangledLanes && (root[index$8] |= entangledLanes);
				rootEntangledLanes &= ~lane;
			}
		}
		function getBumpedLaneForHydration(root, renderLanes) {
			var renderLane = renderLanes & -renderLanes;
			renderLane = 0 !== (renderLane & 42) ? 1 : getBumpedLaneForHydrationByLane(renderLane);
			return 0 !== (renderLane & (root.suspendedLanes | renderLanes)) ? 0 : renderLane;
		}
		function getBumpedLaneForHydrationByLane(lane) {
			switch (lane) {
				case 2:
					lane = 1;
					break;
				case 8:
					lane = 4;
					break;
				case 32:
					lane = 16;
					break;
				case 256:
				case 512:
				case 1024:
				case 2048:
				case 4096:
				case 8192:
				case 16384:
				case 32768:
				case 65536:
				case 131072:
				case 262144:
				case 524288:
				case 1048576:
				case 2097152:
				case 4194304:
				case 8388608:
				case 16777216:
				case 33554432:
					lane = 128;
					break;
				case 268435456:
					lane = 134217728;
					break;
				default: lane = 0;
			}
			return lane;
		}
		function lanesToEventPriority(lanes) {
			lanes &= -lanes;
			return 2 < lanes ? 8 < lanes ? 0 !== (lanes & 134217727) ? 32 : 268435456 : 8 : 2;
		}
		function resolveUpdatePriority() {
			var updatePriority = ReactDOMSharedInternals.p;
			if (0 !== updatePriority) return updatePriority;
			updatePriority = window.event;
			return void 0 === updatePriority ? 32 : getEventPriority(updatePriority.type);
		}
		function runWithPriority(priority, fn) {
			var previousPriority = ReactDOMSharedInternals.p;
			try {
				return ReactDOMSharedInternals.p = priority, fn();
			} finally {
				ReactDOMSharedInternals.p = previousPriority;
			}
		}
		var randomKey = Math.random().toString(36).slice(2);
		var internalInstanceKey = "__reactFiber$" + randomKey;
		var internalPropsKey = "__reactProps$" + randomKey;
		var internalContainerInstanceKey = "__reactContainer$" + randomKey;
		var internalEventHandlersKey = "__reactEvents$" + randomKey;
		var internalEventHandlerListenersKey = "__reactListeners$" + randomKey;
		var internalEventHandlesSetKey = "__reactHandles$" + randomKey;
		var internalRootNodeResourcesKey = "__reactResources$" + randomKey;
		var internalHoistableMarker = "__reactMarker$" + randomKey;
		var internalLoadPendingKey = "__reactLoad$" + randomKey;
		function detachDeletedInstance(node) {
			delete node[internalInstanceKey];
			delete node[internalPropsKey];
			delete node[internalEventHandlerListenersKey];
			delete node[internalEventHandlesSetKey];
		}
		function getClosestInstanceFromNode(targetNode) {
			var targetInst;
			if (targetInst = targetNode[internalInstanceKey]) return targetInst;
			for (var parentNode = targetNode.parentNode; parentNode;) {
				if (targetInst = parentNode[internalContainerInstanceKey] || parentNode[internalInstanceKey]) {
					parentNode = targetInst.alternate;
					if (null !== targetInst.child || null !== parentNode && null !== parentNode.child) for (targetNode = getParentHydrationBoundary(targetNode); null !== targetNode;) {
						if (parentNode = targetNode[internalInstanceKey]) return parentNode;
						targetNode = getParentHydrationBoundary(targetNode);
					}
					return targetInst;
				}
				targetNode = parentNode;
				parentNode = targetNode.parentNode;
			}
			return null;
		}
		function getInstanceFromNode(node) {
			if (node = node[internalInstanceKey] || node[internalContainerInstanceKey]) {
				var tag = node.tag;
				if (5 === tag || 6 === tag || 13 === tag || 31 === tag || 26 === tag || 27 === tag || 3 === tag) return node;
			}
			return null;
		}
		function getNodeFromInstance(inst) {
			var tag = inst.tag;
			if (5 === tag || 26 === tag || 27 === tag || 6 === tag) return inst.stateNode;
			throw Error(formatProdErrorMessage(33));
		}
		function getResourcesFromRoot(root) {
			var resources = root[internalRootNodeResourcesKey];
			resources || (resources = root[internalRootNodeResourcesKey] = {
				hoistableStyles: new Map(),
				hoistableScripts: new Map()
			});
			return resources;
		}
		function markNodeAsHoistable(node) {
			node[internalHoistableMarker] = !0;
		}
		function clearPendingLoadOnNode(node) {
			node[internalLoadPendingKey] = void 0;
		}
		var allNativeEvents = new Set();
		var registrationNameDependencies = {};
		function registerTwoPhaseEvent(registrationName, dependencies) {
			registerDirectEvent(registrationName, dependencies);
			registerDirectEvent(registrationName + "Capture", dependencies);
		}
		function registerDirectEvent(registrationName, dependencies) {
			registrationNameDependencies[registrationName] = dependencies;
			for (registrationName = 0; registrationName < dependencies.length; registrationName++) allNativeEvents.add(dependencies[registrationName]);
		}
		var VALID_ATTRIBUTE_NAME_REGEX = RegExp("^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$");
		var illegalAttributeNameCache = {};
		var validatedAttributeNameCache = {};
		function isAttributeNameSafe(attributeName) {
			if (hasOwnProperty.call(validatedAttributeNameCache, attributeName)) return !0;
			if (hasOwnProperty.call(illegalAttributeNameCache, attributeName)) return !1;
			if (VALID_ATTRIBUTE_NAME_REGEX.test(attributeName)) return validatedAttributeNameCache[attributeName] = !0;
			illegalAttributeNameCache[attributeName] = !0;
			return !1;
		}
		var viewTransitionMutationContext = !1;
		function pushMutationContext() {
			var prev = viewTransitionMutationContext;
			viewTransitionMutationContext = !1;
			return prev;
		}
		function setValueForAttribute(node, name, value) {
			if (isAttributeNameSafe(name)) if (null === value) node.removeAttribute(name);
			else {
				switch (typeof value) {
					case "undefined":
					case "function":
					case "symbol":
						node.removeAttribute(name);
						return;
					case "boolean":
						var prefix$10 = name.toLowerCase().slice(0, 5);
						if ("data-" !== prefix$10 && "aria-" !== prefix$10) {
							node.removeAttribute(name);
							return;
						}
				}
				node.setAttribute(name, value);
			}
		}
		function setValueForKnownAttribute(node, name, value) {
			if (null === value) node.removeAttribute(name);
			else {
				switch (typeof value) {
					case "undefined":
					case "function":
					case "symbol":
					case "boolean":
						node.removeAttribute(name);
						return;
				}
				node.setAttribute(name, value);
			}
		}
		function setValueForNamespacedAttribute(node, namespace, name, value) {
			if (null === value) node.removeAttribute(name);
			else {
				switch (typeof value) {
					case "undefined":
					case "function":
					case "symbol":
					case "boolean":
						node.removeAttribute(name);
						return;
				}
				node.setAttributeNS(namespace, name, value);
			}
		}
		function getToStringValue(value) {
			switch (typeof value) {
				case "bigint":
				case "boolean":
				case "number":
				case "string":
				case "undefined": return value;
				case "object": return value;
				default: return "";
			}
		}
		function isCheckable(elem) {
			var type = elem.type;
			return (elem = elem.nodeName) && "input" === elem.toLowerCase() && ("checkbox" === type || "radio" === type);
		}
		function trackValueOnNode(node, valueField, currentValue) {
			var descriptor = Object.getOwnPropertyDescriptor(node.constructor.prototype, valueField);
			if (!node.hasOwnProperty(valueField) && "undefined" !== typeof descriptor && "function" === typeof descriptor.get && "function" === typeof descriptor.set) {
				var get = descriptor.get, set = descriptor.set;
				Object.defineProperty(node, valueField, {
					configurable: !0,
					get: function() {
						return get.call(this);
					},
					set: function(value) {
						currentValue = "" + value;
						set.call(this, value);
					}
				});
				Object.defineProperty(node, valueField, { enumerable: descriptor.enumerable });
				return {
					getValue: function() {
						return currentValue;
					},
					setValue: function(value) {
						currentValue = "" + value;
					},
					stopTracking: function() {
						node._valueTracker = null;
						delete node[valueField];
					}
				};
			}
		}
		function track(node) {
			if (!node._valueTracker) {
				var valueField = isCheckable(node) ? "checked" : "value";
				node._valueTracker = trackValueOnNode(node, valueField, "" + node[valueField]);
			}
		}
		function updateValueIfChanged(node) {
			if (!node) return !1;
			var tracker = node._valueTracker;
			if (!tracker) return !0;
			var lastValue = tracker.getValue();
			var value = "";
			node && (value = isCheckable(node) ? node.checked ? "true" : "false" : node.value);
			node = value;
			return node !== lastValue ? (tracker.setValue(node), !0) : !1;
		}
		var escapeSelectorAttributeValueInsideDoubleQuotesRegex = /[\n"\\]/g;
		function escapeSelectorAttributeValueInsideDoubleQuotes(value) {
			return value.replace(escapeSelectorAttributeValueInsideDoubleQuotesRegex, function(ch) {
				return "\\" + ch.charCodeAt(0).toString(16) + " ";
			});
		}
		function updateInput(element, value, defaultValue, lastDefaultValue, checked, defaultChecked, type, name) {
			element.name = "";
			null != type && "function" !== typeof type && "symbol" !== typeof type && "boolean" !== typeof type ? element.type = type : element.removeAttribute("type");
			if (null != value) if ("number" === type) {
				if (0 === value && "" === element.value || element.value != value) element.value = "" + getToStringValue(value);
			} else element.value !== "" + getToStringValue(value) && (element.value = "" + getToStringValue(value));
			else "submit" !== type && "reset" !== type || element.removeAttribute("value");
			null != value ? "number" === type && element.value == value ? setDefaultValue(element, getToStringValue(element.value)) : setDefaultValue(element, getToStringValue(value)) : null != defaultValue ? setDefaultValue(element, getToStringValue(defaultValue)) : null != lastDefaultValue && element.removeAttribute("value");
			null == checked && null != defaultChecked && (element.defaultChecked = !!defaultChecked);
			null != checked && (element.checked = checked && "function" !== typeof checked && "symbol" !== typeof checked);
			null != name && "function" !== typeof name && "symbol" !== typeof name && "boolean" !== typeof name ? element.name = "" + getToStringValue(name) : element.removeAttribute("name");
		}
		function initInput(element, value, defaultValue, checked, defaultChecked, type, name, isHydrating) {
			null != type && "function" !== typeof type && "symbol" !== typeof type && "boolean" !== typeof type && (element.type = type);
			if (null != value || null != defaultValue) {
				if (!("submit" !== type && "reset" !== type || void 0 !== value && null !== value)) {
					track(element);
					return;
				}
				defaultValue = null != defaultValue ? "" + getToStringValue(defaultValue) : "";
				value = null != value ? "" + getToStringValue(value) : defaultValue;
				isHydrating || value === element.value || (element.value = value);
				element.defaultValue = value;
			}
			checked = null != checked ? checked : defaultChecked;
			checked = "function" !== typeof checked && "symbol" !== typeof checked && !!checked;
			element.checked = isHydrating ? element.checked : !!checked;
			element.defaultChecked = !!checked;
			null != name && "function" !== typeof name && "symbol" !== typeof name && "boolean" !== typeof name && (element.name = name);
			track(element);
		}
		function setDefaultValue(node, value) {
			node.defaultValue !== "" + value && (node.defaultValue = "" + value);
		}
		function updateOptions(node, multiple, propValue, setDefaultSelected) {
			node = node.options;
			if (multiple) {
				multiple = {};
				for (var i = 0; i < propValue.length; i++) multiple["$" + propValue[i]] = !0;
				for (propValue = 0; propValue < node.length; propValue++) i = multiple.hasOwnProperty("$" + node[propValue].value), node[propValue].selected !== i && (node[propValue].selected = i), i && setDefaultSelected && (node[propValue].defaultSelected = !0);
			} else {
				propValue = "" + getToStringValue(propValue);
				multiple = null;
				for (i = 0; i < node.length; i++) {
					if (node[i].value === propValue) {
						node[i].selected = !0;
						setDefaultSelected && (node[i].defaultSelected = !0);
						return;
					}
					null !== multiple || node[i].disabled || (multiple = node[i]);
				}
				null !== multiple && (multiple.selected = !0);
			}
		}
		function updateTextarea(element, value, defaultValue) {
			if (null != value && (value = "" + getToStringValue(value), value !== element.value && (element.value = value), null == defaultValue)) {
				element.defaultValue !== value && (element.defaultValue = value);
				return;
			}
			element.defaultValue = null != defaultValue ? "" + getToStringValue(defaultValue) : "";
		}
		function initTextarea(element, value, defaultValue, children) {
			if (null == value) {
				if (null != children) {
					if (null != defaultValue) throw Error(formatProdErrorMessage(92));
					if (isArrayImpl(children)) {
						if (1 < children.length) throw Error(formatProdErrorMessage(93));
						children = children[0];
					}
					defaultValue = children;
				}
				defaultValue ??= "";
				value = defaultValue;
			}
			defaultValue = getToStringValue(value);
			element.defaultValue = defaultValue;
			children = element.textContent;
			children === defaultValue && "" !== children && null !== children && (element.value = children);
			track(element);
		}
		function setTextContent(node, text) {
			if (text) {
				var firstChild = node.firstChild;
				if (firstChild && firstChild === node.lastChild && 3 === firstChild.nodeType) {
					firstChild.nodeValue = text;
					return;
				}
			}
			node.textContent = text;
		}
		var unitlessNumbers = new Set("animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp".split(" "));
		function setValueForStyle(style, styleName, value) {
			var isCustomProperty = 0 === styleName.indexOf("--");
			null == value || "boolean" === typeof value || "" === value ? isCustomProperty ? style.setProperty(styleName, "") : "float" === styleName ? style.cssFloat = "" : style[styleName] = "" : isCustomProperty ? style.setProperty(styleName, value) : "number" !== typeof value || 0 === value || unitlessNumbers.has(styleName) ? "float" === styleName ? style.cssFloat = value : style[styleName] = ("" + value).trim() : style[styleName] = value + "px";
		}
		function setValueForStyles(node, styles, prevStyles) {
			if (null != styles && "object" !== typeof styles) throw Error(formatProdErrorMessage(62));
			node = node.style;
			if (null != prevStyles) {
				for (var styleName in prevStyles) !prevStyles.hasOwnProperty(styleName) || null != styles && styles.hasOwnProperty(styleName) || (0 === styleName.indexOf("--") ? node.setProperty(styleName, "") : "float" === styleName ? node.cssFloat = "" : node[styleName] = "", viewTransitionMutationContext = !0);
				for (var styleName$16 in styles) styleName = styles[styleName$16], styles.hasOwnProperty(styleName$16) && prevStyles[styleName$16] !== styleName && (setValueForStyle(node, styleName$16, styleName), viewTransitionMutationContext = !0);
			} else for (var styleName$17 in styles) styles.hasOwnProperty(styleName$17) && setValueForStyle(node, styleName$17, styles[styleName$17]);
		}
		function isCustomElement(tagName) {
			if (-1 === tagName.indexOf("-")) return !1;
			switch (tagName) {
				case "annotation-xml":
				case "color-profile":
				case "font-face":
				case "font-face-src":
				case "font-face-uri":
				case "font-face-format":
				case "font-face-name":
				case "missing-glyph": return !1;
				default: return !0;
			}
		}
		var aliases = new Map([
			["acceptCharset", "accept-charset"],
			["htmlFor", "for"],
			["httpEquiv", "http-equiv"],
			["crossOrigin", "crossorigin"],
			["accentHeight", "accent-height"],
			["alignmentBaseline", "alignment-baseline"],
			["arabicForm", "arabic-form"],
			["baselineShift", "baseline-shift"],
			["capHeight", "cap-height"],
			["clipPath", "clip-path"],
			["clipRule", "clip-rule"],
			["colorInterpolation", "color-interpolation"],
			["colorInterpolationFilters", "color-interpolation-filters"],
			["colorProfile", "color-profile"],
			["colorRendering", "color-rendering"],
			["dominantBaseline", "dominant-baseline"],
			["enableBackground", "enable-background"],
			["fillOpacity", "fill-opacity"],
			["fillRule", "fill-rule"],
			["floodColor", "flood-color"],
			["floodOpacity", "flood-opacity"],
			["fontFamily", "font-family"],
			["fontSize", "font-size"],
			["fontSizeAdjust", "font-size-adjust"],
			["fontStretch", "font-stretch"],
			["fontStyle", "font-style"],
			["fontVariant", "font-variant"],
			["fontWeight", "font-weight"],
			["glyphName", "glyph-name"],
			["glyphOrientationHorizontal", "glyph-orientation-horizontal"],
			["glyphOrientationVertical", "glyph-orientation-vertical"],
			["horizAdvX", "horiz-adv-x"],
			["horizOriginX", "horiz-origin-x"],
			["imageRendering", "image-rendering"],
			["letterSpacing", "letter-spacing"],
			["lightingColor", "lighting-color"],
			["markerEnd", "marker-end"],
			["markerMid", "marker-mid"],
			["markerStart", "marker-start"],
			["maskType", "mask-type"],
			["overlinePosition", "overline-position"],
			["overlineThickness", "overline-thickness"],
			["paintOrder", "paint-order"],
			["panose-1", "panose-1"],
			["pointerEvents", "pointer-events"],
			["renderingIntent", "rendering-intent"],
			["shapeRendering", "shape-rendering"],
			["stopColor", "stop-color"],
			["stopOpacity", "stop-opacity"],
			["strikethroughPosition", "strikethrough-position"],
			["strikethroughThickness", "strikethrough-thickness"],
			["strokeDasharray", "stroke-dasharray"],
			["strokeDashoffset", "stroke-dashoffset"],
			["strokeLinecap", "stroke-linecap"],
			["strokeLinejoin", "stroke-linejoin"],
			["strokeMiterlimit", "stroke-miterlimit"],
			["strokeOpacity", "stroke-opacity"],
			["strokeWidth", "stroke-width"],
			["textAnchor", "text-anchor"],
			["textDecoration", "text-decoration"],
			["textRendering", "text-rendering"],
			["transformOrigin", "transform-origin"],
			["underlinePosition", "underline-position"],
			["underlineThickness", "underline-thickness"],
			["unicodeBidi", "unicode-bidi"],
			["unicodeRange", "unicode-range"],
			["unitsPerEm", "units-per-em"],
			["vAlphabetic", "v-alphabetic"],
			["vHanging", "v-hanging"],
			["vIdeographic", "v-ideographic"],
			["vMathematical", "v-mathematical"],
			["vectorEffect", "vector-effect"],
			["vertAdvY", "vert-adv-y"],
			["vertOriginX", "vert-origin-x"],
			["vertOriginY", "vert-origin-y"],
			["wordSpacing", "word-spacing"],
			["writingMode", "writing-mode"],
			["xmlnsXlink", "xmlns:xlink"],
			["xHeight", "x-height"]
		]);
		var isJavaScriptProtocol = /^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;
		function sanitizeURL(url) {
			return isJavaScriptProtocol.test("" + url) ? "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')" : url;
		}
		function noop$1() {}
		var currentReplayingEvent = null;
		function getEventTarget(nativeEvent) {
			nativeEvent = nativeEvent.target || nativeEvent.srcElement || window;
			nativeEvent.correspondingUseElement && (nativeEvent = nativeEvent.correspondingUseElement);
			return 3 === nativeEvent.nodeType ? nativeEvent.parentNode : nativeEvent;
		}
		var restoreTarget = null;
		var restoreQueue = null;
		function restoreStateOfTarget(target) {
			var internalInstance = getInstanceFromNode(target);
			if (internalInstance && (target = internalInstance.stateNode)) {
				var props = target[internalPropsKey] || null;
				a: switch (target = internalInstance.stateNode, internalInstance.type) {
					case "input":
						updateInput(target, props.value, props.defaultValue, props.defaultValue, props.checked, props.defaultChecked, props.type, props.name);
						internalInstance = props.name;
						if ("radio" === props.type && null != internalInstance) {
							for (props = target; props.parentNode;) props = props.parentNode;
							props = props.querySelectorAll("input[name=\"" + escapeSelectorAttributeValueInsideDoubleQuotes("" + internalInstance) + "\"][type=\"radio\"]");
							for (internalInstance = 0; internalInstance < props.length; internalInstance++) {
								var otherNode = props[internalInstance];
								if (otherNode !== target && otherNode.form === target.form) {
									var otherProps = otherNode[internalPropsKey] || null;
									if (!otherProps) throw Error(formatProdErrorMessage(90));
									updateInput(otherNode, otherProps.value, otherProps.defaultValue, otherProps.defaultValue, otherProps.checked, otherProps.defaultChecked, otherProps.type, otherProps.name);
								}
							}
							for (internalInstance = 0; internalInstance < props.length; internalInstance++) otherNode = props[internalInstance], otherNode.form === target.form && updateValueIfChanged(otherNode);
						}
						break a;
					case "textarea":
						updateTextarea(target, props.value, props.defaultValue);
						break a;
					case "select": internalInstance = props.value, null != internalInstance && updateOptions(target, !!props.multiple, internalInstance, !1);
				}
			}
		}
		var isInsideEventHandler = !1;
		function batchedUpdates$1(fn, a, b) {
			if (isInsideEventHandler) return fn(a, b);
			isInsideEventHandler = !0;
			try {
				return fn(a);
			} finally {
				if (isInsideEventHandler = !1, null !== restoreTarget || null !== restoreQueue) {
					if (flushSyncWork$1(), restoreTarget && (a = restoreTarget, fn = restoreQueue, restoreQueue = restoreTarget = null, restoreStateOfTarget(a), fn)) for (a = 0; a < fn.length; a++) restoreStateOfTarget(fn[a]);
				}
			}
		}
		function getListener(inst, registrationName) {
			var stateNode = inst.stateNode;
			if (null === stateNode) return null;
			var props = stateNode[internalPropsKey] || null;
			if (null === props) return null;
			stateNode = props[registrationName];
			a: switch (registrationName) {
				case "onClick":
				case "onClickCapture":
				case "onDoubleClick":
				case "onDoubleClickCapture":
				case "onMouseDown":
				case "onMouseDownCapture":
				case "onMouseMove":
				case "onMouseMoveCapture":
				case "onMouseUp":
				case "onMouseUpCapture":
				case "onMouseEnter":
					(props = !props.disabled) || (inst = inst.type, props = !("button" === inst || "input" === inst || "select" === inst || "textarea" === inst));
					inst = !props;
					break a;
				default: inst = !1;
			}
			if (inst) return null;
			if (stateNode && "function" !== typeof stateNode) throw Error(formatProdErrorMessage(231, registrationName, typeof stateNode));
			return stateNode;
		}
		var canUseDOM = !("undefined" === typeof window || "undefined" === typeof window.document || "undefined" === typeof window.document.createElement);
		var passiveBrowserEventsSupported = !1;
		if (canUseDOM) try {
			var options = {};
			Object.defineProperty(options, "passive", { get: function() {
				passiveBrowserEventsSupported = !0;
			} });
			window.addEventListener("test", options, options);
			window.removeEventListener("test", options, options);
		} catch (e) {
			passiveBrowserEventsSupported = !1;
		}
		var root = null;
		var startText = null;
		var fallbackText = null;
		function getData() {
			if (fallbackText) return fallbackText;
			var start, startValue = startText, startLength = startValue.length, end, endValue = "value" in root ? root.value : root.textContent, endLength = endValue.length;
			for (start = 0; start < startLength && startValue[start] === endValue[start]; start++);
			var minEnd = startLength - start;
			for (end = 1; end <= minEnd && startValue[startLength - end] === endValue[endLength - end]; end++);
			return fallbackText = endValue.slice(start, 1 < end ? 1 - end : void 0);
		}
		function getEventCharCode(nativeEvent) {
			var keyCode = nativeEvent.keyCode;
			"charCode" in nativeEvent ? (nativeEvent = nativeEvent.charCode, 0 === nativeEvent && 13 === keyCode && (nativeEvent = 13)) : nativeEvent = keyCode;
			10 === nativeEvent && (nativeEvent = 13);
			return 32 <= nativeEvent || 13 === nativeEvent ? nativeEvent : 0;
		}
		function functionThatReturnsTrue() {
			return !0;
		}
		function functionThatReturnsFalse() {
			return !1;
		}
		function createSyntheticEvent(Interface) {
			function SyntheticBaseEvent(reactName, reactEventType, targetInst, nativeEvent, nativeEventTarget) {
				this._reactName = reactName;
				this._targetInst = targetInst;
				this.type = reactEventType;
				this.nativeEvent = nativeEvent;
				this.target = nativeEventTarget;
				this.currentTarget = null;
				for (var propName in Interface) Interface.hasOwnProperty(propName) && (reactName = Interface[propName], this[propName] = reactName ? reactName(nativeEvent) : nativeEvent[propName]);
				this.isDefaultPrevented = (null != nativeEvent.defaultPrevented ? nativeEvent.defaultPrevented : !1 === nativeEvent.returnValue) ? functionThatReturnsTrue : functionThatReturnsFalse;
				this.isPropagationStopped = functionThatReturnsFalse;
				return this;
			}
			assign(SyntheticBaseEvent.prototype, {
				preventDefault: function() {
					this.defaultPrevented = !0;
					var event = this.nativeEvent;
					event && (event.preventDefault ? event.preventDefault() : "unknown" !== typeof event.returnValue && (event.returnValue = !1), this.isDefaultPrevented = functionThatReturnsTrue);
				},
				stopPropagation: function() {
					var event = this.nativeEvent;
					event && (event.stopPropagation ? event.stopPropagation() : "unknown" !== typeof event.cancelBubble && (event.cancelBubble = !0), this.isPropagationStopped = functionThatReturnsTrue);
				},
				persist: function() {},
				isPersistent: functionThatReturnsTrue
			});
			return SyntheticBaseEvent;
		}
		var EventInterface = {
			eventPhase: 0,
			bubbles: 0,
			cancelable: 0,
			timeStamp: function(event) {
				return event.timeStamp || Date.now();
			},
			defaultPrevented: 0,
			isTrusted: 0
		};
		var SyntheticEvent = createSyntheticEvent(EventInterface);
		var UIEventInterface = assign({}, EventInterface, {
			view: 0,
			detail: 0
		});
		var SyntheticUIEvent = createSyntheticEvent(UIEventInterface);
		var lastMovementX;
		var lastMovementY;
		var lastMouseEvent;
		var MouseEventInterface = assign({}, UIEventInterface, {
			screenX: 0,
			screenY: 0,
			clientX: 0,
			clientY: 0,
			pageX: 0,
			pageY: 0,
			ctrlKey: 0,
			shiftKey: 0,
			altKey: 0,
			metaKey: 0,
			getModifierState: getEventModifierState,
			button: 0,
			buttons: 0,
			relatedTarget: function(event) {
				return void 0 === event.relatedTarget ? event.fromElement === event.srcElement ? event.toElement : event.fromElement : event.relatedTarget;
			},
			movementX: function(event) {
				if ("movementX" in event) return event.movementX;
				event !== lastMouseEvent && (lastMouseEvent && "mousemove" === event.type ? (lastMovementX = event.screenX - lastMouseEvent.screenX, lastMovementY = event.screenY - lastMouseEvent.screenY) : lastMovementY = lastMovementX = 0, lastMouseEvent = event);
				return lastMovementX;
			},
			movementY: function(event) {
				return "movementY" in event ? event.movementY : lastMovementY;
			}
		});
		var SyntheticMouseEvent = createSyntheticEvent(MouseEventInterface);
		var SyntheticDragEvent = createSyntheticEvent(assign({}, MouseEventInterface, { dataTransfer: 0 }));
		var SyntheticFocusEvent = createSyntheticEvent(assign({}, UIEventInterface, { relatedTarget: 0 }));
		var SyntheticAnimationEvent = createSyntheticEvent(assign({}, EventInterface, {
			animationName: 0,
			elapsedTime: 0,
			pseudoElement: 0
		}));
		var SyntheticClipboardEvent = createSyntheticEvent(assign({}, EventInterface, { clipboardData: function(event) {
			return "clipboardData" in event ? event.clipboardData : window.clipboardData;
		} }));
		var SyntheticCompositionEvent = createSyntheticEvent(assign({}, EventInterface, { data: 0 }));
		var normalizeKey = {
			Esc: "Escape",
			Spacebar: " ",
			Left: "ArrowLeft",
			Up: "ArrowUp",
			Right: "ArrowRight",
			Down: "ArrowDown",
			Del: "Delete",
			Win: "OS",
			Menu: "ContextMenu",
			Apps: "ContextMenu",
			Scroll: "ScrollLock",
			MozPrintableKey: "Unidentified"
		};
		var translateToKey = {
			8: "Backspace",
			9: "Tab",
			12: "Clear",
			13: "Enter",
			16: "Shift",
			17: "Control",
			18: "Alt",
			19: "Pause",
			20: "CapsLock",
			27: "Escape",
			32: " ",
			33: "PageUp",
			34: "PageDown",
			35: "End",
			36: "Home",
			37: "ArrowLeft",
			38: "ArrowUp",
			39: "ArrowRight",
			40: "ArrowDown",
			45: "Insert",
			46: "Delete",
			112: "F1",
			113: "F2",
			114: "F3",
			115: "F4",
			116: "F5",
			117: "F6",
			118: "F7",
			119: "F8",
			120: "F9",
			121: "F10",
			122: "F11",
			123: "F12",
			144: "NumLock",
			145: "ScrollLock",
			224: "Meta"
		};
		var modifierKeyToProp = {
			Alt: "altKey",
			Control: "ctrlKey",
			Meta: "metaKey",
			Shift: "shiftKey"
		};
		function modifierStateGetter(keyArg) {
			var nativeEvent = this.nativeEvent;
			return nativeEvent.getModifierState ? nativeEvent.getModifierState(keyArg) : (keyArg = modifierKeyToProp[keyArg]) ? !!nativeEvent[keyArg] : !1;
		}
		function getEventModifierState() {
			return modifierStateGetter;
		}
		var SyntheticKeyboardEvent = createSyntheticEvent(assign({}, UIEventInterface, {
			key: function(nativeEvent) {
				if (nativeEvent.key) {
					var key = normalizeKey[nativeEvent.key] || nativeEvent.key;
					if ("Unidentified" !== key) return key;
				}
				return "keypress" === nativeEvent.type ? (nativeEvent = getEventCharCode(nativeEvent), 13 === nativeEvent ? "Enter" : String.fromCharCode(nativeEvent)) : "keydown" === nativeEvent.type || "keyup" === nativeEvent.type ? translateToKey[nativeEvent.keyCode] || "Unidentified" : "";
			},
			code: 0,
			location: 0,
			ctrlKey: 0,
			shiftKey: 0,
			altKey: 0,
			metaKey: 0,
			repeat: 0,
			locale: 0,
			getModifierState: getEventModifierState,
			charCode: function(event) {
				return "keypress" === event.type ? getEventCharCode(event) : 0;
			},
			keyCode: function(event) {
				return "keydown" === event.type || "keyup" === event.type ? event.keyCode : 0;
			},
			which: function(event) {
				return "keypress" === event.type ? getEventCharCode(event) : "keydown" === event.type || "keyup" === event.type ? event.keyCode : 0;
			}
		}));
		var SyntheticPointerEvent = createSyntheticEvent(assign({}, MouseEventInterface, {
			pointerId: 0,
			width: 0,
			height: 0,
			pressure: 0,
			tangentialPressure: 0,
			tiltX: 0,
			tiltY: 0,
			twist: 0,
			pointerType: 0,
			isPrimary: 0
		}));
		var SyntheticSubmitEvent = createSyntheticEvent(assign({}, EventInterface, { submitter: 0 }));
		var SyntheticTouchEvent = createSyntheticEvent(assign({}, UIEventInterface, {
			touches: 0,
			targetTouches: 0,
			changedTouches: 0,
			altKey: 0,
			metaKey: 0,
			ctrlKey: 0,
			shiftKey: 0,
			getModifierState: getEventModifierState
		}));
		var SyntheticTransitionEvent = createSyntheticEvent(assign({}, EventInterface, {
			propertyName: 0,
			elapsedTime: 0,
			pseudoElement: 0
		}));
		var SyntheticWheelEvent = createSyntheticEvent(assign({}, MouseEventInterface, {
			deltaX: function(event) {
				return "deltaX" in event ? event.deltaX : "wheelDeltaX" in event ? -event.wheelDeltaX : 0;
			},
			deltaY: function(event) {
				return "deltaY" in event ? event.deltaY : "wheelDeltaY" in event ? -event.wheelDeltaY : "wheelDelta" in event ? -event.wheelDelta : 0;
			},
			deltaZ: 0,
			deltaMode: 0
		}));
		var SyntheticToggleEvent = createSyntheticEvent(assign({}, EventInterface, {
			newState: 0,
			oldState: 0,
			source: 0
		}));
		var END_KEYCODES = [
			9,
			13,
			27,
			32
		];
		var canUseCompositionEvent = canUseDOM && "CompositionEvent" in window;
		var documentMode = null;
		canUseDOM && "documentMode" in document && (documentMode = document.documentMode);
		var canUseTextInputEvent = canUseDOM && "TextEvent" in window && !documentMode;
		var useFallbackCompositionData = canUseDOM && (!canUseCompositionEvent || documentMode && 8 < documentMode && 11 >= documentMode);
		var SPACEBAR_CHAR = String.fromCharCode(32);
		var hasSpaceKeypress = !1;
		function isFallbackCompositionEnd(domEventName, nativeEvent) {
			switch (domEventName) {
				case "keyup": return -1 !== END_KEYCODES.indexOf(nativeEvent.keyCode);
				case "keydown": return 229 !== nativeEvent.keyCode;
				case "keypress":
				case "mousedown":
				case "focusout": return !0;
				default: return !1;
			}
		}
		function getDataFromCustomEvent(nativeEvent) {
			nativeEvent = nativeEvent.detail;
			return "object" === typeof nativeEvent && "data" in nativeEvent ? nativeEvent.data : null;
		}
		var isComposing = !1;
		function getNativeBeforeInputChars(domEventName, nativeEvent) {
			switch (domEventName) {
				case "compositionend": return getDataFromCustomEvent(nativeEvent);
				case "keypress":
					if (32 !== nativeEvent.which) return null;
					hasSpaceKeypress = !0;
					return SPACEBAR_CHAR;
				case "textInput": return domEventName = nativeEvent.data, domEventName === SPACEBAR_CHAR && hasSpaceKeypress ? null : domEventName;
				default: return null;
			}
		}
		function getFallbackBeforeInputChars(domEventName, nativeEvent) {
			if (isComposing) return "compositionend" === domEventName || !canUseCompositionEvent && isFallbackCompositionEnd(domEventName, nativeEvent) ? (domEventName = getData(), fallbackText = startText = root = null, isComposing = !1, domEventName) : null;
			switch (domEventName) {
				case "paste": return null;
				case "keypress":
					if (!(nativeEvent.ctrlKey || nativeEvent.altKey || nativeEvent.metaKey) || nativeEvent.ctrlKey && nativeEvent.altKey) {
						if (nativeEvent.char && 1 < nativeEvent.char.length) return nativeEvent.char;
						if (nativeEvent.which) return String.fromCharCode(nativeEvent.which);
					}
					return null;
				case "compositionend": return useFallbackCompositionData && "ko" !== nativeEvent.locale ? null : nativeEvent.data;
				default: return null;
			}
		}
		var supportedInputTypes = {
			color: !0,
			date: !0,
			datetime: !0,
			"datetime-local": !0,
			email: !0,
			month: !0,
			number: !0,
			password: !0,
			range: !0,
			search: !0,
			tel: !0,
			text: !0,
			time: !0,
			url: !0,
			week: !0
		};
		function isTextInputElement(elem) {
			var nodeName = elem && elem.nodeName && elem.nodeName.toLowerCase();
			return "input" === nodeName ? !!supportedInputTypes[elem.type] : "textarea" === nodeName ? !0 : !1;
		}
		function createAndAccumulateChangeEvent(dispatchQueue, inst, nativeEvent, target) {
			restoreTarget ? restoreQueue ? restoreQueue.push(target) : restoreQueue = [target] : restoreTarget = target;
			inst = accumulateTwoPhaseListeners(inst, "onChange");
			0 < inst.length && (nativeEvent = new SyntheticEvent("onChange", "change", null, nativeEvent, target), dispatchQueue.push({
				event: nativeEvent,
				listeners: inst
			}));
		}
		var activeElement$1 = null;
		var activeElementInst$1 = null;
		function runEventInBatch(dispatchQueue) {
			processDispatchQueue(dispatchQueue, 0);
		}
		function getInstIfValueChanged(targetInst) {
			if (updateValueIfChanged(getNodeFromInstance(targetInst))) return targetInst;
		}
		function getTargetInstForChangeEvent(domEventName, targetInst) {
			if ("change" === domEventName) return targetInst;
		}
		var isInputEventSupported = !1;
		if (canUseDOM) {
			var JSCompiler_inline_result$jscomp$318;
			if (canUseDOM) {
				var isSupported$jscomp$inline_474 = "oninput" in document;
				if (!isSupported$jscomp$inline_474) {
					var element$jscomp$inline_475 = document.createElement("div");
					element$jscomp$inline_475.setAttribute("oninput", "return;");
					isSupported$jscomp$inline_474 = "function" === typeof element$jscomp$inline_475.oninput;
				}
				JSCompiler_inline_result$jscomp$318 = isSupported$jscomp$inline_474;
			} else JSCompiler_inline_result$jscomp$318 = !1;
			isInputEventSupported = JSCompiler_inline_result$jscomp$318 && (!document.documentMode || 9 < document.documentMode);
		}
		function stopWatchingForValueChange() {
			activeElement$1 && (activeElement$1.detachEvent("onpropertychange", handlePropertyChange), activeElementInst$1 = activeElement$1 = null);
		}
		function handlePropertyChange(nativeEvent) {
			if ("value" === nativeEvent.propertyName && getInstIfValueChanged(activeElementInst$1)) {
				var dispatchQueue = [];
				createAndAccumulateChangeEvent(dispatchQueue, activeElementInst$1, nativeEvent, getEventTarget(nativeEvent));
				batchedUpdates$1(runEventInBatch, dispatchQueue);
			}
		}
		function handleEventsForInputEventPolyfill(domEventName, target, targetInst) {
			"focusin" === domEventName ? (stopWatchingForValueChange(), activeElement$1 = target, activeElementInst$1 = targetInst, activeElement$1.attachEvent("onpropertychange", handlePropertyChange)) : "focusout" === domEventName && stopWatchingForValueChange();
		}
		function getTargetInstForInputEventPolyfill(domEventName) {
			if ("selectionchange" === domEventName || "keyup" === domEventName || "keydown" === domEventName) return getInstIfValueChanged(activeElementInst$1);
		}
		function getTargetInstForClickEvent(domEventName, targetInst) {
			if ("click" === domEventName) return getInstIfValueChanged(targetInst);
		}
		function getTargetInstForInputOrChangeEvent(domEventName, targetInst) {
			if ("input" === domEventName || "change" === domEventName) return getInstIfValueChanged(targetInst);
		}
		function is(x, y) {
			return x === y && (0 !== x || 1 / x === 1 / y) || x !== x && y !== y;
		}
		var objectIs = "function" === typeof Object.is ? Object.is : is;
		function shallowEqual(objA, objB) {
			if (objectIs(objA, objB)) return !0;
			if ("object" !== typeof objA || null === objA || "object" !== typeof objB || null === objB) return !1;
			var keysA = Object.keys(objA), keysB = Object.keys(objB);
			if (keysA.length !== keysB.length) return !1;
			for (keysB = 0; keysB < keysA.length; keysB++) {
				var currentKey = keysA[keysB];
				if (!hasOwnProperty.call(objB, currentKey) || !objectIs(objA[currentKey], objB[currentKey])) return !1;
			}
			return !0;
		}
		function getActiveElement(doc) {
			doc = doc || ("undefined" !== typeof document ? document : void 0);
			if ("undefined" === typeof doc) return null;
			try {
				return doc.activeElement || doc.body;
			} catch (e$20) {
				return doc.body;
			}
		}
		function getLeafNode(node) {
			for (; node && node.firstChild;) node = node.firstChild;
			return node;
		}
		function getNodeForCharacterOffset(root, offset) {
			var node = getLeafNode(root);
			root = 0;
			for (var nodeEnd; node;) {
				if (3 === node.nodeType) {
					nodeEnd = root + node.textContent.length;
					if (root <= offset && nodeEnd >= offset) return {
						node,
						offset: offset - root
					};
					root = nodeEnd;
				}
				a: {
					for (; node;) {
						if (node.nextSibling) {
							node = node.nextSibling;
							break a;
						}
						node = node.parentNode;
					}
					node = void 0;
				}
				node = getLeafNode(node);
			}
		}
		function containsNode(outerNode, innerNode) {
			return outerNode && innerNode ? outerNode === innerNode ? !0 : outerNode && 3 === outerNode.nodeType ? !1 : innerNode && 3 === innerNode.nodeType ? containsNode(outerNode, innerNode.parentNode) : "contains" in outerNode ? outerNode.contains(innerNode) : outerNode.compareDocumentPosition ? !!(outerNode.compareDocumentPosition(innerNode) & 16) : !1 : !1;
		}
		function getActiveElementDeep(containerInfo) {
			containerInfo = null != containerInfo && null != containerInfo.ownerDocument && null != containerInfo.ownerDocument.defaultView ? containerInfo.ownerDocument.defaultView : window;
			for (var element = getActiveElement(containerInfo.document); element instanceof containerInfo.HTMLIFrameElement;) {
				try {
					var JSCompiler_inline_result = "string" === typeof element.contentWindow.location.href;
				} catch (err) {
					JSCompiler_inline_result = !1;
				}
				if (JSCompiler_inline_result) containerInfo = element.contentWindow;
				else break;
				element = getActiveElement(containerInfo.document);
			}
			return element;
		}
		function hasSelectionCapabilities(elem) {
			var nodeName = elem && elem.nodeName && elem.nodeName.toLowerCase();
			return nodeName && ("input" === nodeName && ("text" === elem.type || "search" === elem.type || "tel" === elem.type || "url" === elem.type || "password" === elem.type) || "textarea" === nodeName || "true" === elem.contentEditable);
		}
		var skipSelectionChangeEvent = canUseDOM && "documentMode" in document && 11 >= document.documentMode;
		var activeElement = null;
		var activeElementInst = null;
		var lastSelection = null;
		var mouseDown = !1;
		function constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget) {
			var doc = nativeEventTarget.window === nativeEventTarget ? nativeEventTarget.document : 9 === nativeEventTarget.nodeType ? nativeEventTarget : nativeEventTarget.ownerDocument;
			mouseDown || null == activeElement || activeElement !== getActiveElement(doc) || (doc = activeElement, "selectionStart" in doc && hasSelectionCapabilities(doc) ? doc = {
				start: doc.selectionStart,
				end: doc.selectionEnd
			} : (doc = (doc.ownerDocument && doc.ownerDocument.defaultView || window).getSelection(), doc = {
				anchorNode: doc.anchorNode,
				anchorOffset: doc.anchorOffset,
				focusNode: doc.focusNode,
				focusOffset: doc.focusOffset
			}), lastSelection && shallowEqual(lastSelection, doc) || (lastSelection = doc, doc = accumulateTwoPhaseListeners(activeElementInst, "onSelect"), 0 < doc.length && (nativeEvent = new SyntheticEvent("onSelect", "select", null, nativeEvent, nativeEventTarget), dispatchQueue.push({
				event: nativeEvent,
				listeners: doc
			}), nativeEvent.target = activeElement)));
		}
		function makePrefixMap(styleProp, eventName) {
			var prefixes = {};
			prefixes[styleProp.toLowerCase()] = eventName.toLowerCase();
			prefixes["Webkit" + styleProp] = "webkit" + eventName;
			prefixes["Moz" + styleProp] = "moz" + eventName;
			return prefixes;
		}
		var vendorPrefixes = {
			animationend: makePrefixMap("Animation", "AnimationEnd"),
			animationiteration: makePrefixMap("Animation", "AnimationIteration"),
			animationstart: makePrefixMap("Animation", "AnimationStart"),
			transitionrun: makePrefixMap("Transition", "TransitionRun"),
			transitionstart: makePrefixMap("Transition", "TransitionStart"),
			transitioncancel: makePrefixMap("Transition", "TransitionCancel"),
			transitionend: makePrefixMap("Transition", "TransitionEnd")
		};
		var prefixedEventNames = {};
		var style = {};
		canUseDOM && (style = document.createElement("div").style, "AnimationEvent" in window || (delete vendorPrefixes.animationend.animation, delete vendorPrefixes.animationiteration.animation, delete vendorPrefixes.animationstart.animation), "TransitionEvent" in window || delete vendorPrefixes.transitionend.transition);
		function getVendorPrefixedEventName(eventName) {
			if (prefixedEventNames[eventName]) return prefixedEventNames[eventName];
			if (!vendorPrefixes[eventName]) return eventName;
			var prefixMap = vendorPrefixes[eventName], styleProp;
			for (styleProp in prefixMap) if (prefixMap.hasOwnProperty(styleProp) && styleProp in style) return prefixedEventNames[eventName] = prefixMap[styleProp];
			return eventName;
		}
		var ANIMATION_END = getVendorPrefixedEventName("animationend");
		var ANIMATION_ITERATION = getVendorPrefixedEventName("animationiteration");
		var ANIMATION_START = getVendorPrefixedEventName("animationstart");
		var TRANSITION_RUN = getVendorPrefixedEventName("transitionrun");
		var TRANSITION_START = getVendorPrefixedEventName("transitionstart");
		var TRANSITION_CANCEL = getVendorPrefixedEventName("transitioncancel");
		var TRANSITION_END = getVendorPrefixedEventName("transitionend");
		var topLevelEventsToReactNames = new Map();
		var simpleEventPluginEvents = "abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error fullscreenChange fullscreenError gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(" ");
		simpleEventPluginEvents.push("scrollEnd");
		function registerSimpleEvent(domEventName, reactName) {
			topLevelEventsToReactNames.set(domEventName, reactName);
			registerTwoPhaseEvent(reactName, [domEventName]);
		}
		var globalClientIdCounter$1 = 0;
		function getViewTransitionName(props, instance) {
			if (null != props.name && "auto" !== props.name) return props.name;
			if (null !== instance.autoName) return instance.autoName;
			props = pendingEffectsRoot.identifierPrefix;
			var globalClientId = globalClientIdCounter$1++;
			props = "_" + props + "t_" + globalClientId.toString(32) + "_";
			return instance.autoName = props;
		}
		function getClassNameByType(classByType) {
			if (null == classByType || "string" === typeof classByType) return classByType;
			var className = null, activeTypes = pendingTransitionTypes;
			if (null !== activeTypes) for (var i = 0; i < activeTypes.length; i++) {
				var match = classByType[activeTypes[i]];
				if (null != match) {
					if ("none" === match) return "none";
					className = null == className ? match : className + (" " + match);
				}
			}
			return null == className ? classByType.default : className;
		}
		function getViewTransitionClassName(defaultClass, eventClass) {
			defaultClass = getClassNameByType(defaultClass);
			eventClass = getClassNameByType(eventClass);
			return null == eventClass ? "auto" === defaultClass ? null : defaultClass : "auto" === eventClass ? null : eventClass;
		}
		var reportGlobalError = "function" === typeof reportError ? reportError : function(error) {
			if ("object" === typeof window && "function" === typeof window.ErrorEvent) {
				var event = new window.ErrorEvent("error", {
					bubbles: !0,
					cancelable: !0,
					message: "object" === typeof error && null !== error && "string" === typeof error.message ? String(error.message) : String(error),
					error
				});
				if (!window.dispatchEvent(event)) return;
			} else if ("object" === typeof process && "function" === typeof process.emit) {
				process.emit("uncaughtException", error);
				return;
			}
			console.error(error);
		};
		var concurrentQueues = [];
		var concurrentQueuesIndex = 0;
		var concurrentlyUpdatedLanes = 0;
		function finishQueueingConcurrentUpdates() {
			for (var endIndex = concurrentQueuesIndex, i = concurrentlyUpdatedLanes = concurrentQueuesIndex = 0; i < endIndex;) {
				var fiber = concurrentQueues[i];
				concurrentQueues[i++] = null;
				var queue = concurrentQueues[i];
				concurrentQueues[i++] = null;
				var update = concurrentQueues[i];
				concurrentQueues[i++] = null;
				var lane = concurrentQueues[i];
				concurrentQueues[i++] = null;
				if (null !== queue && null !== update) {
					var pending = queue.pending;
					null === pending ? update.next = update : (update.next = pending.next, pending.next = update);
					queue.pending = update;
				}
				0 !== lane && markUpdateLaneFromFiberToRoot(fiber, update, lane);
			}
		}
		function enqueueUpdate$1(fiber, queue, update, lane) {
			concurrentQueues[concurrentQueuesIndex++] = fiber;
			concurrentQueues[concurrentQueuesIndex++] = queue;
			concurrentQueues[concurrentQueuesIndex++] = update;
			concurrentQueues[concurrentQueuesIndex++] = lane;
			concurrentlyUpdatedLanes |= lane;
			fiber.lanes |= lane;
			fiber = fiber.alternate;
			null !== fiber && (fiber.lanes |= lane);
		}
		function enqueueConcurrentHookUpdate(fiber, queue, update, lane) {
			enqueueUpdate$1(fiber, queue, update, lane);
			return getRootForUpdatedFiber(fiber);
		}
		function enqueueConcurrentRenderForLane(fiber, lane) {
			enqueueUpdate$1(fiber, null, null, lane);
			return getRootForUpdatedFiber(fiber);
		}
		function markUpdateLaneFromFiberToRoot(sourceFiber, update, lane) {
			sourceFiber.lanes |= lane;
			var alternate = sourceFiber.alternate;
			null !== alternate && (alternate.lanes |= lane);
			for (var isHidden = !1, parent = sourceFiber.return; null !== parent;) parent.childLanes |= lane, alternate = parent.alternate, null !== alternate && (alternate.childLanes |= lane), 22 === parent.tag && (sourceFiber = parent.stateNode, null === sourceFiber || sourceFiber._visibility & 1 || (isHidden = !0)), sourceFiber = parent, parent = parent.return;
			return 3 === sourceFiber.tag ? (parent = sourceFiber.stateNode, isHidden && null !== update && (isHidden = 31 - clz32(lane), sourceFiber = parent.hiddenUpdates, alternate = sourceFiber[isHidden], null === alternate ? sourceFiber[isHidden] = [update] : alternate.push(update), update.lane = lane | 536870912), parent) : null;
		}
		function getRootForUpdatedFiber(sourceFiber) {
			if (50 < nestedUpdateCount) throw nestedUpdateCount = 0, rootWithNestedUpdates = null, Error(formatProdErrorMessage(185));
			for (var parent = sourceFiber.return; null !== parent;) sourceFiber = parent, parent = sourceFiber.return;
			return 3 === sourceFiber.tag ? sourceFiber.stateNode : null;
		}
		var emptyContextObject = {};
		function FiberNode(tag, pendingProps, key, mode) {
			this.tag = tag;
			this.key = key;
			this.sibling = this.child = this.return = this.stateNode = this.type = this.elementType = null;
			this.index = 0;
			this.refCleanup = this.ref = null;
			this.pendingProps = pendingProps;
			this.dependencies = this.memoizedState = this.updateQueue = this.memoizedProps = null;
			this.mode = mode;
			this.subtreeFlags = this.flags = 0;
			this.deletions = null;
			this.childLanes = this.lanes = 0;
			this.alternate = null;
		}
		function createFiberImplClass(tag, pendingProps, key, mode) {
			return new FiberNode(tag, pendingProps, key, mode);
		}
		function shouldConstruct(Component) {
			Component = Component.prototype;
			return !(!Component || !Component.isReactComponent);
		}
		function createWorkInProgress(current, pendingProps) {
			var workInProgress = current.alternate;
			null === workInProgress ? (workInProgress = createFiberImplClass(current.tag, pendingProps, current.key, current.mode), workInProgress.elementType = current.elementType, workInProgress.type = current.type, workInProgress.stateNode = current.stateNode, workInProgress.alternate = current, current.alternate = workInProgress) : (workInProgress.pendingProps = pendingProps, workInProgress.type = current.type, workInProgress.flags = 0, workInProgress.subtreeFlags = 0, workInProgress.deletions = null);
			workInProgress.flags = current.flags & 1206910976;
			workInProgress.childLanes = current.childLanes;
			workInProgress.lanes = current.lanes;
			workInProgress.child = current.child;
			workInProgress.memoizedProps = current.memoizedProps;
			workInProgress.memoizedState = current.memoizedState;
			workInProgress.updateQueue = current.updateQueue;
			pendingProps = current.dependencies;
			workInProgress.dependencies = null === pendingProps ? null : {
				lanes: pendingProps.lanes,
				firstContext: pendingProps.firstContext
			};
			workInProgress.sibling = current.sibling;
			workInProgress.index = current.index;
			workInProgress.ref = current.ref;
			workInProgress.refCleanup = current.refCleanup;
			return workInProgress;
		}
		function resetWorkInProgress(workInProgress, renderLanes) {
			workInProgress.flags &= 1206910978;
			var current = workInProgress.alternate;
			null === current ? (workInProgress.childLanes = 0, workInProgress.lanes = renderLanes, workInProgress.child = null, workInProgress.subtreeFlags = 0, workInProgress.memoizedProps = null, workInProgress.memoizedState = null, workInProgress.updateQueue = null, workInProgress.dependencies = null, workInProgress.stateNode = null) : (workInProgress.childLanes = current.childLanes, workInProgress.lanes = current.lanes, workInProgress.child = current.child, workInProgress.subtreeFlags = 0, workInProgress.deletions = null, workInProgress.memoizedProps = current.memoizedProps, workInProgress.memoizedState = current.memoizedState, workInProgress.updateQueue = current.updateQueue, workInProgress.type = current.type, renderLanes = current.dependencies, workInProgress.dependencies = null === renderLanes ? null : {
				lanes: renderLanes.lanes,
				firstContext: renderLanes.firstContext
			});
			return workInProgress;
		}
		function createFiberFromTypeAndProps(type, key, pendingProps, owner, mode, lanes) {
			var fiberTag = 0;
			owner = type;
			if ("function" === typeof owner) shouldConstruct(owner) && (fiberTag = 1);
			else if ("string" === typeof owner) fiberTag = isHostHoistableType(type, pendingProps, contextStackCursor.current) ? 26 : "html" === type || "head" === type || "body" === type ? 27 : 5;
			else a: switch (owner) {
				case REACT_ACTIVITY_TYPE: return type = createFiberImplClass(31, pendingProps, key, mode), type.elementType = REACT_ACTIVITY_TYPE, type.lanes = lanes, type;
				case REACT_FRAGMENT_TYPE: return createFiberFromFragment(pendingProps.children, mode, lanes, key);
				case REACT_STRICT_MODE_TYPE:
					fiberTag = 8;
					mode |= 24;
					break;
				case REACT_PROFILER_TYPE: return type = createFiberImplClass(12, pendingProps, key, mode | 2), type.elementType = REACT_PROFILER_TYPE, type.lanes = lanes, type;
				case REACT_SUSPENSE_TYPE: return type = createFiberImplClass(13, pendingProps, key, mode), type.elementType = REACT_SUSPENSE_TYPE, type.lanes = lanes, type;
				case REACT_SUSPENSE_LIST_TYPE: return type = createFiberImplClass(19, pendingProps, key, mode), type.elementType = REACT_SUSPENSE_LIST_TYPE, type.lanes = lanes, type;
				case REACT_LEGACY_HIDDEN_TYPE:
				case REACT_VIEW_TRANSITION_TYPE: return type = mode | 32, type = createFiberImplClass(30, pendingProps, key, type), type.elementType = REACT_VIEW_TRANSITION_TYPE, type.lanes = lanes, type.stateNode = {
					autoName: null,
					paired: null,
					clones: null,
					ref: null
				}, type;
				default:
					if ("object" === typeof owner && null !== owner) switch (owner.$$typeof) {
						case REACT_CONTEXT_TYPE:
							fiberTag = 10;
							break a;
						case REACT_CONSUMER_TYPE:
							fiberTag = 9;
							break a;
						case REACT_FORWARD_REF_TYPE:
							fiberTag = 11;
							break a;
						case REACT_MEMO_TYPE:
							fiberTag = 14;
							break a;
						case REACT_LAZY_TYPE:
							fiberTag = 16;
							owner = null;
							break a;
					}
					fiberTag = 29;
					pendingProps = Error(formatProdErrorMessage(130, null === type ? "null" : typeof type, ""));
					owner = null;
			}
			key = createFiberImplClass(fiberTag, pendingProps, key, mode);
			key.elementType = type;
			key.type = owner;
			key.lanes = lanes;
			return key;
		}
		function createFiberFromFragment(elements, mode, lanes, key) {
			elements = createFiberImplClass(7, elements, key, mode);
			elements.lanes = lanes;
			return elements;
		}
		function createFiberFromText(content, mode, lanes) {
			content = createFiberImplClass(6, content, null, mode);
			content.lanes = lanes;
			return content;
		}
		function createFiberFromDehydratedFragment(dehydratedNode) {
			var fiber = createFiberImplClass(18, null, null, 0);
			fiber.stateNode = dehydratedNode;
			return fiber;
		}
		function createFiberFromPortal(portal, mode, lanes) {
			mode = createFiberImplClass(4, null !== portal.children ? portal.children : [], portal.key, mode);
			mode.lanes = lanes;
			mode.stateNode = {
				containerInfo: portal.containerInfo,
				pendingChildren: null,
				implementation: portal.implementation
			};
			return mode;
		}
		var CapturedStacks = new WeakMap();
		function createCapturedValueAtFiber(value, source) {
			if ("object" === typeof value && null !== value) {
				var existing = CapturedStacks.get(value);
				if (void 0 !== existing) return existing;
				source = {
					value,
					source,
					stack: getStackByFiberInDevAndProd(source)
				};
				CapturedStacks.set(value, source);
				return source;
			}
			return {
				value,
				source,
				stack: getStackByFiberInDevAndProd(source)
			};
		}
		var forkStack = [];
		var forkStackIndex = 0;
		var treeForkProvider = null;
		var treeForkCount = 0;
		var idStack = [];
		var idStackIndex = 0;
		var treeContextProvider = null;
		var treeContextId = 1;
		var treeContextOverflow = "";
		function pushTreeFork(workInProgress, totalChildren) {
			forkStack[forkStackIndex++] = treeForkCount;
			forkStack[forkStackIndex++] = treeForkProvider;
			treeForkProvider = workInProgress;
			treeForkCount = totalChildren;
		}
		function pushTreeId(workInProgress, totalChildren, index) {
			idStack[idStackIndex++] = treeContextId;
			idStack[idStackIndex++] = treeContextOverflow;
			idStack[idStackIndex++] = treeContextProvider;
			treeContextProvider = workInProgress;
			var baseIdWithLeadingBit = treeContextId;
			workInProgress = treeContextOverflow;
			var baseLength = 32 - clz32(baseIdWithLeadingBit) - 1;
			baseIdWithLeadingBit &= ~(1 << baseLength);
			index += 1;
			var length = 32 - clz32(totalChildren) + baseLength;
			if (30 < length) {
				var numberOfOverflowBits = baseLength - baseLength % 5;
				length = (baseIdWithLeadingBit & (1 << numberOfOverflowBits) - 1).toString(32);
				baseIdWithLeadingBit >>= numberOfOverflowBits;
				baseLength -= numberOfOverflowBits;
				treeContextId = 1 << 32 - clz32(totalChildren) + baseLength | index << baseLength | baseIdWithLeadingBit;
				treeContextOverflow = length + workInProgress;
			} else treeContextId = 1 << length | index << baseLength | baseIdWithLeadingBit, treeContextOverflow = workInProgress;
		}
		function pushMaterializedTreeId(workInProgress) {
			null !== workInProgress.return && (pushTreeFork(workInProgress, 1), pushTreeId(workInProgress, 1, 0));
		}
		function popTreeContext(workInProgress) {
			for (; workInProgress === treeForkProvider;) treeForkProvider = forkStack[--forkStackIndex], forkStack[forkStackIndex] = null, treeForkCount = forkStack[--forkStackIndex], forkStack[forkStackIndex] = null;
			for (; workInProgress === treeContextProvider;) treeContextProvider = idStack[--idStackIndex], idStack[idStackIndex] = null, treeContextOverflow = idStack[--idStackIndex], idStack[idStackIndex] = null, treeContextId = idStack[--idStackIndex], idStack[idStackIndex] = null;
		}
		function restoreSuspendedTreeContext(workInProgress, suspendedContext) {
			idStack[idStackIndex++] = treeContextId;
			idStack[idStackIndex++] = treeContextOverflow;
			idStack[idStackIndex++] = treeContextProvider;
			treeContextId = suspendedContext.id;
			treeContextOverflow = suspendedContext.overflow;
			treeContextProvider = workInProgress;
		}
		var hydrationParentFiber = null;
		var nextHydratableInstance = null;
		var isHydrating = !1;
		var hydrationErrors = null;
		var rootOrSingletonContext = !1;
		var HydrationMismatchException = Error(formatProdErrorMessage(519));
		function throwOnHydrationMismatch(fiber) {
			queueHydrationError(createCapturedValueAtFiber(Error(formatProdErrorMessage(418, 1 < arguments.length && void 0 !== arguments[1] && arguments[1] ? "text" : "HTML", "")), fiber));
			throw HydrationMismatchException;
		}
		function prepareToHydrateHostInstance(fiber) {
			var instance = fiber.stateNode, type = fiber.type, props = fiber.memoizedProps;
			instance[internalInstanceKey] = fiber;
			instance[internalPropsKey] = props;
			switch (type) {
				case "dialog":
					listenToNonDelegatedEvent("cancel", instance);
					listenToNonDelegatedEvent("close", instance);
					break;
				case "iframe":
				case "object":
				case "embed":
					listenToNonDelegatedEvent("load", instance);
					break;
				case "video":
				case "audio":
					for (type = 0; type < mediaEventTypes.length; type++) listenToNonDelegatedEvent(mediaEventTypes[type], instance);
					break;
				case "source":
					listenToNonDelegatedEvent("error", instance);
					break;
				case "img":
				case "image":
				case "link":
					listenToNonDelegatedEvent("error", instance);
					listenToNonDelegatedEvent("load", instance);
					break;
				case "details":
					listenToNonDelegatedEvent("toggle", instance);
					break;
				case "input":
					listenToNonDelegatedEvent("invalid", instance);
					initInput(instance, props.value, props.defaultValue, props.checked, props.defaultChecked, props.type, props.name, !0);
					break;
				case "select":
					listenToNonDelegatedEvent("invalid", instance);
					break;
				case "textarea": listenToNonDelegatedEvent("invalid", instance), initTextarea(instance, props.value, props.defaultValue, props.children);
			}
			type = props.children;
			"string" !== typeof type && "number" !== typeof type && "bigint" !== typeof type || instance.textContent === "" + type || !0 === props.suppressHydrationWarning || checkForUnmatchedText(instance.textContent, type) ? (null != props.popover && (listenToNonDelegatedEvent("beforetoggle", instance), listenToNonDelegatedEvent("toggle", instance)), null != props.onScroll && listenToNonDelegatedEvent("scroll", instance), null != props.onScrollEnd && listenToNonDelegatedEvent("scrollend", instance), null != props.onClick && (instance.onclick = noop$1), instance = !0) : instance = !1;
			instance || throwOnHydrationMismatch(fiber, !0);
		}
		function popToNextHostParent(fiber) {
			for (hydrationParentFiber = fiber.return; hydrationParentFiber;) switch (hydrationParentFiber.tag) {
				case 5:
				case 31:
				case 13:
					rootOrSingletonContext = !1;
					return;
				case 27:
				case 3:
					rootOrSingletonContext = !0;
					return;
				default: hydrationParentFiber = hydrationParentFiber.return;
			}
		}
		function popHydrationState(fiber) {
			if (fiber !== hydrationParentFiber) return !1;
			if (!isHydrating) return popToNextHostParent(fiber), isHydrating = !0, !1;
			var tag = fiber.tag, JSCompiler_temp;
			if (JSCompiler_temp = 3 !== tag && 27 !== tag) {
				if (JSCompiler_temp = 5 === tag) JSCompiler_temp = fiber.type, JSCompiler_temp = !("form" !== JSCompiler_temp && "button" !== JSCompiler_temp) || shouldSetTextContent(fiber.type, fiber.memoizedProps);
				JSCompiler_temp = !JSCompiler_temp;
			}
			JSCompiler_temp && nextHydratableInstance && throwOnHydrationMismatch(fiber);
			popToNextHostParent(fiber);
			if (13 === tag) {
				fiber = fiber.memoizedState;
				fiber = null !== fiber ? fiber.dehydrated : null;
				if (!fiber) throw Error(formatProdErrorMessage(317));
				nextHydratableInstance = getNextHydratableInstanceAfterHydrationBoundary(fiber);
			} else if (31 === tag) {
				fiber = fiber.memoizedState;
				fiber = null !== fiber ? fiber.dehydrated : null;
				if (!fiber) throw Error(formatProdErrorMessage(317));
				nextHydratableInstance = getNextHydratableInstanceAfterHydrationBoundary(fiber);
			} else 27 === tag ? (tag = nextHydratableInstance, isSingletonScope(fiber.type) ? (fiber = previousHydratableOnEnteringScopedSingleton, previousHydratableOnEnteringScopedSingleton = null, nextHydratableInstance = fiber) : nextHydratableInstance = tag) : nextHydratableInstance = hydrationParentFiber ? getNextHydratable(fiber.stateNode.nextSibling) : null;
			return !0;
		}
		function resetHydrationState() {
			nextHydratableInstance = hydrationParentFiber = null;
			isHydrating = !1;
		}
		function upgradeHydrationErrorsToRecoverable() {
			var queuedErrors = hydrationErrors;
			null !== queuedErrors && (null === workInProgressRootRecoverableErrors ? workInProgressRootRecoverableErrors = queuedErrors : workInProgressRootRecoverableErrors.push.apply(workInProgressRootRecoverableErrors, queuedErrors), hydrationErrors = null);
			return queuedErrors;
		}
		function queueHydrationError(error) {
			null === hydrationErrors ? hydrationErrors = [error] : hydrationErrors.push(error);
		}
		var valueCursor = createCursor(null);
		var currentlyRenderingFiber$1 = null;
		var lastContextDependency = null;
		function pushProvider(providerFiber, context, nextValue) {
			push(valueCursor, context._currentValue);
			context._currentValue = nextValue;
		}
		function popProvider(context) {
			context._currentValue = valueCursor.current;
			pop(valueCursor);
		}
		function scheduleContextWorkOnParentPath(parent, renderLanes, propagationRoot) {
			for (; null !== parent;) {
				var alternate = parent.alternate;
				(parent.childLanes & renderLanes) !== renderLanes ? (parent.childLanes |= renderLanes, null !== alternate && (alternate.childLanes |= renderLanes)) : null !== alternate && (alternate.childLanes & renderLanes) !== renderLanes && (alternate.childLanes |= renderLanes);
				if (parent === propagationRoot) break;
				parent = parent.return;
			}
		}
		function propagateContextChanges(workInProgress, contexts, renderLanes, forcePropagateEntireTree) {
			var fiber = workInProgress.child;
			null !== fiber && (fiber.return = workInProgress);
			for (; null !== fiber;) {
				var list = fiber.dependencies;
				if (null !== list) {
					var nextFiber = fiber.child;
					list = list.firstContext;
					a: for (; null !== list;) {
						var dependency = list;
						list = fiber;
						for (var i = 0; i < contexts.length; i++) if (dependency.context === contexts[i]) {
							list.lanes |= renderLanes;
							dependency = list.alternate;
							null !== dependency && (dependency.lanes |= renderLanes);
							scheduleContextWorkOnParentPath(list.return, renderLanes, workInProgress);
							forcePropagateEntireTree || (nextFiber = null);
							break a;
						}
						list = dependency.next;
					}
				} else if (18 === fiber.tag) {
					nextFiber = fiber.return;
					if (null === nextFiber) throw Error(formatProdErrorMessage(341));
					nextFiber.lanes |= renderLanes;
					list = nextFiber.alternate;
					null !== list && (list.lanes |= renderLanes);
					scheduleContextWorkOnParentPath(nextFiber, renderLanes, workInProgress);
					nextFiber = null;
				} else 13 === fiber.tag && null !== fiber.memoizedState && null === fiber.memoizedState.dehydrated ? (fiber.lanes |= renderLanes, nextFiber = fiber.alternate, null !== nextFiber && (nextFiber.lanes |= renderLanes), scheduleContextWorkOnParentPath(fiber.return, renderLanes, workInProgress), nextFiber = fiber.child, nextFiber = null !== nextFiber ? nextFiber.sibling : null) : nextFiber = fiber.child;
				if (null !== nextFiber) nextFiber.return = fiber;
				else for (nextFiber = fiber; null !== nextFiber;) {
					if (nextFiber === workInProgress) {
						nextFiber = null;
						break;
					}
					fiber = nextFiber.sibling;
					if (null !== fiber) {
						fiber.return = nextFiber.return;
						nextFiber = fiber;
						break;
					}
					nextFiber = nextFiber.return;
				}
				fiber = nextFiber;
			}
		}
		function propagateParentContextChanges(current, workInProgress, renderLanes, forcePropagateEntireTree) {
			current = null;
			for (var parent = workInProgress, isInsidePropagationBailout = !1; null !== parent;) {
				if (!isInsidePropagationBailout) {
					if (0 !== (parent.flags & 524288)) isInsidePropagationBailout = !0;
					else if (0 !== (parent.flags & 262144)) break;
				}
				if (10 === parent.tag) {
					var currentParent = parent.alternate;
					if (null === currentParent) throw Error(formatProdErrorMessage(387));
					currentParent = currentParent.memoizedProps;
					if (null !== currentParent) {
						var context = parent.type;
						objectIs(parent.pendingProps.value, currentParent.value) || (null !== current ? current.push(context) : current = [context]);
					}
				} else if (parent === hostTransitionProviderCursor.current) {
					currentParent = parent.alternate;
					if (null === currentParent) throw Error(formatProdErrorMessage(387));
					currentParent.memoizedState.memoizedState !== parent.memoizedState.memoizedState && (null !== current ? current.push(HostTransitionContext) : current = [HostTransitionContext]);
				}
				parent = parent.return;
			}
			null !== current && propagateContextChanges(workInProgress, current, renderLanes, forcePropagateEntireTree);
			workInProgress.flags |= 262144;
			return null !== current;
		}
		function checkIfContextChanged(currentDependencies) {
			for (currentDependencies = currentDependencies.firstContext; null !== currentDependencies;) {
				if (!objectIs(currentDependencies.context._currentValue, currentDependencies.memoizedValue)) return !0;
				currentDependencies = currentDependencies.next;
			}
			return !1;
		}
		function prepareToReadContext(workInProgress) {
			currentlyRenderingFiber$1 = workInProgress;
			lastContextDependency = null;
			workInProgress = workInProgress.dependencies;
			null !== workInProgress && (workInProgress.firstContext = null);
		}
		function readContext(context) {
			return readContextForConsumer(currentlyRenderingFiber$1, context);
		}
		function readContextDuringReconciliation(consumer, context) {
			null === currentlyRenderingFiber$1 && prepareToReadContext(consumer);
			return readContextForConsumer(consumer, context);
		}
		function readContextForConsumer(consumer, context) {
			var value = context._currentValue;
			context = {
				context,
				memoizedValue: value,
				next: null
			};
			if (null === lastContextDependency) {
				if (null === consumer) throw Error(formatProdErrorMessage(308));
				lastContextDependency = context;
				consumer.dependencies = {
					lanes: 0,
					firstContext: context
				};
				consumer.flags |= 524288;
			} else lastContextDependency = lastContextDependency.next = context;
			return value;
		}
		var AbortControllerLocal = "undefined" !== typeof AbortController ? AbortController : function() {
			var listeners = [], signal = this.signal = {
				aborted: !1,
				addEventListener: function(type, listener) {
					listeners.push(listener);
				}
			};
			this.abort = function() {
				signal.aborted = !0;
				listeners.forEach(function(listener) {
					return listener();
				});
			};
		};
		var scheduleCallback$2 = Scheduler.unstable_scheduleCallback;
		var NormalPriority = Scheduler.unstable_NormalPriority;
		var CacheContext = {
			$$typeof: REACT_CONTEXT_TYPE,
			Consumer: null,
			Provider: null,
			_currentValue: null,
			_currentValue2: null,
			_threadCount: 0
		};
		function createCache() {
			return {
				controller: new AbortControllerLocal(),
				data: new Map(),
				refCount: 0
			};
		}
		function releaseCache(cache) {
			cache.refCount--;
			0 === cache.refCount && scheduleCallback$2(NormalPriority, function() {
				cache.controller.abort();
			});
		}
		function queueTransitionTypes(root, transitionTypes) {
			if (0 !== (root.pendingLanes & 4194048)) {
				var queued = root.transitionTypes;
				null === queued && (queued = root.transitionTypes = []);
				for (root = 0; root < transitionTypes.length; root++) {
					var transitionType = transitionTypes[root];
					-1 === queued.indexOf(transitionType) && queued.push(transitionType);
				}
			}
		}
		var entangledTransitionTypes = null;
		function claimQueuedTransitionTypes(root) {
			var claimed = root.transitionTypes;
			root.transitionTypes = null;
			return claimed;
		}
		var currentEntangledListeners = null;
		var currentEntangledPendingCount = 0;
		var currentEntangledLane = 0;
		var currentEntangledActionThenable = null;
		function entangleAsyncAction(transition, thenable) {
			if (null === currentEntangledListeners) {
				var entangledListeners = currentEntangledListeners = [];
				currentEntangledPendingCount = 0;
				currentEntangledLane = requestTransitionLane();
				currentEntangledActionThenable = {
					status: "pending",
					value: void 0,
					then: function(resolve) {
						entangledListeners.push(resolve);
					}
				};
			}
			currentEntangledPendingCount++;
			thenable.then(pingEngtangledActionScope, pingEngtangledActionScope);
			return thenable;
		}
		function pingEngtangledActionScope() {
			if (0 === --currentEntangledPendingCount && (entangledTransitionTypes = null, null !== currentEntangledListeners)) {
				null !== currentEntangledActionThenable && (currentEntangledActionThenable.status = "fulfilled");
				var listeners = currentEntangledListeners;
				currentEntangledListeners = null;
				currentEntangledLane = 0;
				currentEntangledActionThenable = null;
				for (var i = 0; i < listeners.length; i++) (0, listeners[i])();
			}
		}
		function chainThenableValue(thenable, result) {
			var listeners = [], thenableWithOverride = {
				status: "pending",
				value: null,
				reason: null,
				then: function(resolve) {
					listeners.push(resolve);
				}
			};
			thenable.then(function() {
				thenableWithOverride.status = "fulfilled";
				thenableWithOverride.value = result;
				for (var i = 0; i < listeners.length; i++) (0, listeners[i])(result);
			}, function(error) {
				thenableWithOverride.status = "rejected";
				thenableWithOverride.reason = error;
				for (error = 0; error < listeners.length; error++) (0, listeners[error])(void 0);
			});
			return thenableWithOverride;
		}
		var prevOnStartTransitionFinish = ReactSharedInternals.S;
		ReactSharedInternals.S = function(transition, returnValue) {
			globalMostRecentTransitionTime = now();
			"object" === typeof returnValue && null !== returnValue && "function" === typeof returnValue.then && entangleAsyncAction(transition, returnValue);
			if (null !== entangledTransitionTypes) for (var root$28 = firstScheduledRoot; null !== root$28;) queueTransitionTypes(root$28, entangledTransitionTypes), root$28 = root$28.next;
			root$28 = transition.types;
			if (null !== root$28) {
				for (var root$29 = firstScheduledRoot; null !== root$29;) queueTransitionTypes(root$29, root$28), root$29 = root$29.next;
				if (0 !== currentEntangledLane) {
					root$29 = entangledTransitionTypes;
					null === root$29 && (root$29 = entangledTransitionTypes = []);
					for (var i = 0; i < root$28.length; i++) {
						var transitionType = root$28[i];
						-1 === root$29.indexOf(transitionType) && root$29.push(transitionType);
					}
				}
			}
			null !== prevOnStartTransitionFinish && prevOnStartTransitionFinish(transition, returnValue);
		};
		var resumedCache = createCursor(null);
		function peekCacheFromPool() {
			var cacheResumedFromPreviousRender = resumedCache.current;
			return null !== cacheResumedFromPreviousRender ? cacheResumedFromPreviousRender : workInProgressRoot.pooledCache;
		}
		function pushTransition(offscreenWorkInProgress, prevCachePool) {
			null === prevCachePool ? push(resumedCache, resumedCache.current) : push(resumedCache, prevCachePool.pool);
		}
		function getSuspendedCache() {
			var cacheFromPool = peekCacheFromPool();
			return null === cacheFromPool ? null : {
				parent: CacheContext._currentValue,
				pool: cacheFromPool
			};
		}
		var SuspenseException = Error(formatProdErrorMessage(460));
		var SuspenseyCommitException = Error(formatProdErrorMessage(474));
		var SuspenseActionException = Error(formatProdErrorMessage(542));
		var noopSuspenseyCommitThenable = { then: function() {} };
		function isThenableResolved(thenable) {
			thenable = thenable.status;
			return "fulfilled" === thenable || "rejected" === thenable;
		}
		function trackUsedThenable(thenableState, thenable, index) {
			index = thenableState[index];
			void 0 === index ? thenableState.push(thenable) : index !== thenable && (thenable.then(noop$1, noop$1), thenable = index);
			switch (thenable.status) {
				case "fulfilled": return thenable.value;
				case "rejected":
					thenableState = thenable.reason;
					checkIfUseWrappedInAsyncCatch(thenableState);
					if (void 0 === thenableState && !("reason" in thenable)) throw Error(formatProdErrorMessage(600));
					throw thenableState;
				default:
					if ("string" === typeof thenable.status) thenable.then(noop$1, noop$1);
					else {
						thenableState = workInProgressRoot;
						if (null !== thenableState && 100 < thenableState.shellSuspendCounter) throw Error(formatProdErrorMessage(482));
						thenableState = thenable;
						thenableState.status = "pending";
						thenableState.then(function(fulfilledValue) {
							if ("pending" === thenable.status) {
								var fulfilledThenable = thenable;
								fulfilledThenable.status = "fulfilled";
								fulfilledThenable.value = fulfilledValue;
							}
						}, function(error) {
							if ("pending" === thenable.status) {
								var rejectedThenable = thenable;
								rejectedThenable.status = "rejected";
								rejectedThenable.reason = error;
							}
						});
					}
					switch (thenable.status) {
						case "fulfilled": return thenable.value;
						case "rejected": throw thenableState = thenable.reason, checkIfUseWrappedInAsyncCatch(thenableState), thenableState;
					}
					suspendedThenable = thenable;
					throw SuspenseException;
			}
		}
		function resolveLazy(lazyType) {
			try {
				var init = lazyType._init;
				return init(lazyType._payload);
			} catch (x) {
				if (null !== x && "object" === typeof x && "function" === typeof x.then) throw suspendedThenable = x, SuspenseException;
				throw x;
			}
		}
		var suspendedThenable = null;
		function getSuspendedThenable() {
			if (null === suspendedThenable) throw Error(formatProdErrorMessage(459));
			var thenable = suspendedThenable;
			suspendedThenable = null;
			return thenable;
		}
		function checkIfUseWrappedInAsyncCatch(rejectedReason) {
			if (rejectedReason === SuspenseException || rejectedReason === SuspenseActionException) throw Error(formatProdErrorMessage(483));
		}
		var thenableState$1 = null;
		var thenableIndexCounter$1 = 0;
		function unwrapThenable(thenable) {
			var index = thenableIndexCounter$1;
			thenableIndexCounter$1 += 1;
			null === thenableState$1 && (thenableState$1 = []);
			return trackUsedThenable(thenableState$1, thenable, index);
		}
		function coerceRef(workInProgress, element) {
			element = element.props.ref;
			workInProgress.ref = void 0 !== element ? element : null;
		}
		function throwOnInvalidObjectTypeImpl(returnFiber, newChild) {
			if (newChild.$$typeof === REACT_LEGACY_ELEMENT_TYPE) throw Error(formatProdErrorMessage(525));
			returnFiber = Object.prototype.toString.call(newChild);
			throw Error(formatProdErrorMessage(31, "[object Object]" === returnFiber ? "object with keys {" + Object.keys(newChild).join(", ") + "}" : returnFiber));
		}
		function createChildReconciler(shouldTrackSideEffects) {
			function deleteChild(returnFiber, childToDelete) {
				if (shouldTrackSideEffects) {
					var deletions = returnFiber.deletions;
					null === deletions ? (returnFiber.deletions = [childToDelete], returnFiber.flags |= 16) : deletions.push(childToDelete);
				}
			}
			function deleteRemainingChildren(returnFiber, currentFirstChild) {
				if (!shouldTrackSideEffects) return null;
				for (; null !== currentFirstChild;) deleteChild(returnFiber, currentFirstChild), currentFirstChild = currentFirstChild.sibling;
				return null;
			}
			function mapRemainingChildren(currentFirstChild) {
				for (var existingChildren = new Map(); null !== currentFirstChild;) null === currentFirstChild.key ? existingChildren.set(currentFirstChild.index, currentFirstChild) : existingChildren.set(currentFirstChild.key, currentFirstChild), currentFirstChild = currentFirstChild.sibling;
				return existingChildren;
			}
			function useFiber(fiber, pendingProps) {
				fiber = createWorkInProgress(fiber, pendingProps);
				fiber.index = 0;
				fiber.sibling = null;
				return fiber;
			}
			function placeChild(newFiber, lastPlacedIndex, newIndex) {
				newFiber.index = newIndex;
				if (!shouldTrackSideEffects) return newFiber.flags |= 1048576, lastPlacedIndex;
				newIndex = newFiber.alternate;
				if (null !== newIndex) return newIndex = newIndex.index, newIndex < lastPlacedIndex ? (newFiber.flags |= 2, lastPlacedIndex) : newIndex;
				newFiber.flags |= 134217730;
				return lastPlacedIndex;
			}
			function placeSingleChild(newFiber) {
				shouldTrackSideEffects && null === newFiber.alternate && (newFiber.flags |= 134217730);
				return newFiber;
			}
			function updateTextNode(returnFiber, current, textContent, lanes) {
				if (null === current || 6 !== current.tag) return current = createFiberFromText(textContent, returnFiber.mode, lanes), current.return = returnFiber, current;
				current = useFiber(current, textContent);
				current.return = returnFiber;
				return current;
			}
			function updateElement(returnFiber, current, element, lanes) {
				var elementType = element.type;
				if (elementType === REACT_FRAGMENT_TYPE) return returnFiber = updateFragment(returnFiber, current, element.props.children, lanes, element.key), coerceRef(returnFiber, element), returnFiber;
				if (null !== current && (current.elementType === elementType || "object" === typeof elementType && null !== elementType && elementType.$$typeof === REACT_LAZY_TYPE && resolveLazy(elementType) === current.type)) return current = useFiber(current, element.props), coerceRef(current, element), current.return = returnFiber, current;
				current = createFiberFromTypeAndProps(element.type, element.key, element.props, null, returnFiber.mode, lanes);
				coerceRef(current, element);
				current.return = returnFiber;
				return current;
			}
			function updatePortal(returnFiber, current, portal, lanes) {
				if (null === current || 4 !== current.tag || current.stateNode.containerInfo !== portal.containerInfo || current.stateNode.implementation !== portal.implementation) return current = createFiberFromPortal(portal, returnFiber.mode, lanes), current.return = returnFiber, current;
				current = useFiber(current, portal.children || []);
				current.return = returnFiber;
				return current;
			}
			function updateFragment(returnFiber, current, fragment, lanes, key) {
				if (null === current || 7 !== current.tag) return current = createFiberFromFragment(fragment, returnFiber.mode, lanes, key), current.return = returnFiber, current;
				current = useFiber(current, fragment);
				current.return = returnFiber;
				return current;
			}
			function createChild(returnFiber, newChild, lanes) {
				if ("string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild) return newChild = createFiberFromText("" + newChild, returnFiber.mode, lanes), newChild.return = returnFiber, newChild;
				if ("object" === typeof newChild && null !== newChild) {
					switch (newChild.$$typeof) {
						case REACT_ELEMENT_TYPE: return lanes = createFiberFromTypeAndProps(newChild.type, newChild.key, newChild.props, null, returnFiber.mode, lanes), coerceRef(lanes, newChild), lanes.return = returnFiber, lanes;
						case REACT_PORTAL_TYPE: return newChild = createFiberFromPortal(newChild, returnFiber.mode, lanes), newChild.return = returnFiber, newChild;
						case REACT_LAZY_TYPE: return newChild = resolveLazy(newChild), createChild(returnFiber, newChild, lanes);
					}
					if (isArrayImpl(newChild) || getIteratorFn(newChild)) return newChild = createFiberFromFragment(newChild, returnFiber.mode, lanes, null), newChild.return = returnFiber, newChild;
					if ("function" === typeof newChild.then) return createChild(returnFiber, unwrapThenable(newChild), lanes);
					if (newChild.$$typeof === REACT_CONTEXT_TYPE) return createChild(returnFiber, readContextDuringReconciliation(returnFiber, newChild), lanes);
					throwOnInvalidObjectTypeImpl(returnFiber, newChild);
				}
				return null;
			}
			function updateSlot(returnFiber, oldFiber, newChild, lanes) {
				var key = null !== oldFiber ? oldFiber.key : null;
				if ("string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild) return null !== key ? null : updateTextNode(returnFiber, oldFiber, "" + newChild, lanes);
				if ("object" === typeof newChild && null !== newChild) {
					switch (newChild.$$typeof) {
						case REACT_ELEMENT_TYPE: return newChild.key === key ? updateElement(returnFiber, oldFiber, newChild, lanes) : null;
						case REACT_PORTAL_TYPE: return newChild.key === key ? updatePortal(returnFiber, oldFiber, newChild, lanes) : null;
						case REACT_LAZY_TYPE: return newChild = resolveLazy(newChild), updateSlot(returnFiber, oldFiber, newChild, lanes);
					}
					if (isArrayImpl(newChild) || getIteratorFn(newChild)) return null !== key ? null : updateFragment(returnFiber, oldFiber, newChild, lanes, null);
					if ("function" === typeof newChild.then) return updateSlot(returnFiber, oldFiber, unwrapThenable(newChild), lanes);
					if (newChild.$$typeof === REACT_CONTEXT_TYPE) return updateSlot(returnFiber, oldFiber, readContextDuringReconciliation(returnFiber, newChild), lanes);
					throwOnInvalidObjectTypeImpl(returnFiber, newChild);
				}
				return null;
			}
			function updateFromMap(existingChildren, returnFiber, newIdx, newChild, lanes) {
				if ("string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild) return existingChildren = existingChildren.get(newIdx) || null, updateTextNode(returnFiber, existingChildren, "" + newChild, lanes);
				if ("object" === typeof newChild && null !== newChild) {
					switch (newChild.$$typeof) {
						case REACT_ELEMENT_TYPE: return existingChildren = existingChildren.get(null === newChild.key ? newIdx : newChild.key) || null, updateElement(returnFiber, existingChildren, newChild, lanes);
						case REACT_PORTAL_TYPE: return existingChildren = existingChildren.get(null === newChild.key ? newIdx : newChild.key) || null, updatePortal(returnFiber, existingChildren, newChild, lanes);
						case REACT_LAZY_TYPE: return newChild = resolveLazy(newChild), updateFromMap(existingChildren, returnFiber, newIdx, newChild, lanes);
					}
					if (isArrayImpl(newChild) || getIteratorFn(newChild)) return existingChildren = existingChildren.get(newIdx) || null, updateFragment(returnFiber, existingChildren, newChild, lanes, null);
					if ("function" === typeof newChild.then) return updateFromMap(existingChildren, returnFiber, newIdx, unwrapThenable(newChild), lanes);
					if (newChild.$$typeof === REACT_CONTEXT_TYPE) return updateFromMap(existingChildren, returnFiber, newIdx, readContextDuringReconciliation(returnFiber, newChild), lanes);
					throwOnInvalidObjectTypeImpl(returnFiber, newChild);
				}
				return null;
			}
			function reconcileChildrenArray(returnFiber, currentFirstChild, newChildren, lanes) {
				for (var resultingFirstChild = null, previousNewFiber = null, oldFiber = currentFirstChild, newIdx = currentFirstChild = 0, nextOldFiber = null; null !== oldFiber && newIdx < newChildren.length; newIdx++) {
					oldFiber.index > newIdx ? (nextOldFiber = oldFiber, oldFiber = null) : nextOldFiber = oldFiber.sibling;
					var newFiber = updateSlot(returnFiber, oldFiber, newChildren[newIdx], lanes);
					if (null === newFiber) {
						null === oldFiber && (oldFiber = nextOldFiber);
						break;
					}
					shouldTrackSideEffects && oldFiber && null === newFiber.alternate && deleteChild(returnFiber, oldFiber);
					currentFirstChild = placeChild(newFiber, currentFirstChild, newIdx);
					null === previousNewFiber ? resultingFirstChild = newFiber : previousNewFiber.sibling = newFiber;
					previousNewFiber = newFiber;
					oldFiber = nextOldFiber;
				}
				if (newIdx === newChildren.length) return deleteRemainingChildren(returnFiber, oldFiber), isHydrating && pushTreeFork(returnFiber, newIdx), resultingFirstChild;
				if (null === oldFiber) {
					for (; newIdx < newChildren.length; newIdx++) oldFiber = createChild(returnFiber, newChildren[newIdx], lanes), null !== oldFiber && (currentFirstChild = placeChild(oldFiber, currentFirstChild, newIdx), null === previousNewFiber ? resultingFirstChild = oldFiber : previousNewFiber.sibling = oldFiber, previousNewFiber = oldFiber);
					isHydrating && pushTreeFork(returnFiber, newIdx);
					return resultingFirstChild;
				}
				for (oldFiber = mapRemainingChildren(oldFiber); newIdx < newChildren.length; newIdx++) nextOldFiber = updateFromMap(oldFiber, returnFiber, newIdx, newChildren[newIdx], lanes), null !== nextOldFiber && (shouldTrackSideEffects && (newFiber = nextOldFiber.alternate, null !== newFiber && oldFiber.delete(null === newFiber.key ? newIdx : newFiber.key)), currentFirstChild = placeChild(nextOldFiber, currentFirstChild, newIdx), null === previousNewFiber ? resultingFirstChild = nextOldFiber : previousNewFiber.sibling = nextOldFiber, previousNewFiber = nextOldFiber);
				shouldTrackSideEffects && oldFiber.forEach(function(child) {
					return deleteChild(returnFiber, child);
				});
				isHydrating && pushTreeFork(returnFiber, newIdx);
				return resultingFirstChild;
			}
			function reconcileChildrenIterator(returnFiber, currentFirstChild, newChildren, lanes) {
				if (null == newChildren) throw Error(formatProdErrorMessage(151));
				for (var resultingFirstChild = null, previousNewFiber = null, oldFiber = currentFirstChild, newIdx = currentFirstChild = 0, nextOldFiber = null, step = newChildren.next(); null !== oldFiber && !step.done; newIdx++, step = newChildren.next()) {
					oldFiber.index > newIdx ? (nextOldFiber = oldFiber, oldFiber = null) : nextOldFiber = oldFiber.sibling;
					var newFiber = updateSlot(returnFiber, oldFiber, step.value, lanes);
					if (null === newFiber) {
						null === oldFiber && (oldFiber = nextOldFiber);
						break;
					}
					shouldTrackSideEffects && oldFiber && null === newFiber.alternate && deleteChild(returnFiber, oldFiber);
					currentFirstChild = placeChild(newFiber, currentFirstChild, newIdx);
					null === previousNewFiber ? resultingFirstChild = newFiber : previousNewFiber.sibling = newFiber;
					previousNewFiber = newFiber;
					oldFiber = nextOldFiber;
				}
				if (step.done) return deleteRemainingChildren(returnFiber, oldFiber), isHydrating && pushTreeFork(returnFiber, newIdx), resultingFirstChild;
				if (null === oldFiber) {
					for (; !step.done; newIdx++, step = newChildren.next()) step = createChild(returnFiber, step.value, lanes), null !== step && (currentFirstChild = placeChild(step, currentFirstChild, newIdx), null === previousNewFiber ? resultingFirstChild = step : previousNewFiber.sibling = step, previousNewFiber = step);
					isHydrating && pushTreeFork(returnFiber, newIdx);
					return resultingFirstChild;
				}
				for (oldFiber = mapRemainingChildren(oldFiber); !step.done; newIdx++, step = newChildren.next()) step = updateFromMap(oldFiber, returnFiber, newIdx, step.value, lanes), null !== step && (shouldTrackSideEffects && (nextOldFiber = step.alternate, null !== nextOldFiber && oldFiber.delete(null === nextOldFiber.key ? newIdx : nextOldFiber.key)), currentFirstChild = placeChild(step, currentFirstChild, newIdx), null === previousNewFiber ? resultingFirstChild = step : previousNewFiber.sibling = step, previousNewFiber = step);
				shouldTrackSideEffects && oldFiber.forEach(function(child) {
					return deleteChild(returnFiber, child);
				});
				isHydrating && pushTreeFork(returnFiber, newIdx);
				return resultingFirstChild;
			}
			function reconcileChildFibersImpl(returnFiber, currentFirstChild, newChild, lanes) {
				"object" === typeof newChild && null !== newChild && newChild.type === REACT_FRAGMENT_TYPE && null === newChild.key && void 0 === newChild.props.ref && (newChild = newChild.props.children);
				if ("object" === typeof newChild && null !== newChild) {
					switch (newChild.$$typeof) {
						case REACT_ELEMENT_TYPE:
							a: {
								for (var key = newChild.key; null !== currentFirstChild;) {
									if (currentFirstChild.key === key) {
										key = newChild.type;
										if (key === REACT_FRAGMENT_TYPE) {
											if (7 === currentFirstChild.tag) {
												deleteRemainingChildren(returnFiber, currentFirstChild.sibling);
												lanes = useFiber(currentFirstChild, newChild.props.children);
												coerceRef(lanes, newChild);
												lanes.return = returnFiber;
												returnFiber = lanes;
												break a;
											}
										} else if (currentFirstChild.elementType === key || "object" === typeof key && null !== key && key.$$typeof === REACT_LAZY_TYPE && resolveLazy(key) === currentFirstChild.type) {
											deleteRemainingChildren(returnFiber, currentFirstChild.sibling);
											lanes = useFiber(currentFirstChild, newChild.props);
											coerceRef(lanes, newChild);
											lanes.return = returnFiber;
											returnFiber = lanes;
											break a;
										}
										deleteRemainingChildren(returnFiber, currentFirstChild);
										break;
									} else deleteChild(returnFiber, currentFirstChild);
									currentFirstChild = currentFirstChild.sibling;
								}
								newChild.type === REACT_FRAGMENT_TYPE ? (lanes = createFiberFromFragment(newChild.props.children, returnFiber.mode, lanes, newChild.key), coerceRef(lanes, newChild), lanes.return = returnFiber, returnFiber = lanes) : (lanes = createFiberFromTypeAndProps(newChild.type, newChild.key, newChild.props, null, returnFiber.mode, lanes), coerceRef(lanes, newChild), lanes.return = returnFiber, returnFiber = lanes);
							}
							return placeSingleChild(returnFiber);
						case REACT_PORTAL_TYPE:
							a: {
								for (key = newChild.key; null !== currentFirstChild;) {
									if (currentFirstChild.key === key) if (4 === currentFirstChild.tag && currentFirstChild.stateNode.containerInfo === newChild.containerInfo && currentFirstChild.stateNode.implementation === newChild.implementation) {
										deleteRemainingChildren(returnFiber, currentFirstChild.sibling);
										lanes = useFiber(currentFirstChild, newChild.children || []);
										lanes.return = returnFiber;
										returnFiber = lanes;
										break a;
									} else {
										deleteRemainingChildren(returnFiber, currentFirstChild);
										break;
									}
									else deleteChild(returnFiber, currentFirstChild);
									currentFirstChild = currentFirstChild.sibling;
								}
								lanes = createFiberFromPortal(newChild, returnFiber.mode, lanes);
								lanes.return = returnFiber;
								returnFiber = lanes;
							}
							return placeSingleChild(returnFiber);
						case REACT_LAZY_TYPE: return newChild = resolveLazy(newChild), reconcileChildFibersImpl(returnFiber, currentFirstChild, newChild, lanes);
					}
					if (isArrayImpl(newChild)) return reconcileChildrenArray(returnFiber, currentFirstChild, newChild, lanes);
					if (getIteratorFn(newChild)) {
						key = getIteratorFn(newChild);
						if ("function" !== typeof key) throw Error(formatProdErrorMessage(150));
						newChild = key.call(newChild);
						return reconcileChildrenIterator(returnFiber, currentFirstChild, newChild, lanes);
					}
					if ("function" === typeof newChild.then) return reconcileChildFibersImpl(returnFiber, currentFirstChild, unwrapThenable(newChild), lanes);
					if (newChild.$$typeof === REACT_CONTEXT_TYPE) return reconcileChildFibersImpl(returnFiber, currentFirstChild, readContextDuringReconciliation(returnFiber, newChild), lanes);
					throwOnInvalidObjectTypeImpl(returnFiber, newChild);
				}
				return "string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild ? (newChild = "" + newChild, null !== currentFirstChild && 6 === currentFirstChild.tag ? (deleteRemainingChildren(returnFiber, currentFirstChild.sibling), lanes = useFiber(currentFirstChild, newChild), lanes.return = returnFiber, returnFiber = lanes) : (deleteRemainingChildren(returnFiber, currentFirstChild), lanes = createFiberFromText(newChild, returnFiber.mode, lanes), lanes.return = returnFiber, returnFiber = lanes), placeSingleChild(returnFiber)) : deleteRemainingChildren(returnFiber, currentFirstChild);
			}
			return function(returnFiber, currentFirstChild, newChild, lanes) {
				try {
					thenableIndexCounter$1 = 0;
					var firstChildFiber = reconcileChildFibersImpl(returnFiber, currentFirstChild, newChild, lanes);
					thenableState$1 = null;
					return firstChildFiber;
				} catch (x) {
					if (x === SuspenseException || x === SuspenseActionException) throw x;
					var fiber = createFiberImplClass(29, x, null, returnFiber.mode);
					fiber.lanes = lanes;
					fiber.return = returnFiber;
					return fiber;
				}
			};
		}
		var reconcileChildFibers = createChildReconciler(!0);
		var mountChildFibers = createChildReconciler(!1);
		var hasForceUpdate = !1;
		function initializeUpdateQueue(fiber) {
			fiber.updateQueue = {
				baseState: fiber.memoizedState,
				firstBaseUpdate: null,
				lastBaseUpdate: null,
				shared: {
					pending: null,
					lanes: 0,
					hiddenCallbacks: null
				},
				callbacks: null
			};
		}
		function cloneUpdateQueue(current, workInProgress) {
			current = current.updateQueue;
			workInProgress.updateQueue === current && (workInProgress.updateQueue = {
				baseState: current.baseState,
				firstBaseUpdate: current.firstBaseUpdate,
				lastBaseUpdate: current.lastBaseUpdate,
				shared: current.shared,
				callbacks: null
			});
		}
		function createUpdate(lane) {
			return {
				lane,
				tag: 0,
				payload: null,
				callback: null,
				next: null
			};
		}
		function enqueueUpdate(fiber, update, lane) {
			var updateQueue = fiber.updateQueue;
			if (null === updateQueue) return null;
			updateQueue = updateQueue.shared;
			if (0 !== (executionContext & 2)) {
				var pending = updateQueue.pending;
				null === pending ? update.next = update : (update.next = pending.next, pending.next = update);
				updateQueue.pending = update;
				update = getRootForUpdatedFiber(fiber);
				markUpdateLaneFromFiberToRoot(fiber, null, lane);
				return update;
			}
			enqueueUpdate$1(fiber, updateQueue, update, lane);
			return getRootForUpdatedFiber(fiber);
		}
		function entangleTransitions(root, fiber, lane) {
			fiber = fiber.updateQueue;
			if (null !== fiber && (fiber = fiber.shared, 0 !== (lane & 4194048))) {
				var queueLanes = fiber.lanes;
				queueLanes &= root.pendingLanes;
				lane |= queueLanes;
				fiber.lanes = lane;
				markRootEntangled(root, lane);
			}
		}
		function enqueueCapturedUpdate(workInProgress, capturedUpdate) {
			var queue = workInProgress.updateQueue, current = workInProgress.alternate;
			if (null !== current && (current = current.updateQueue, queue === current)) {
				var newFirst = null, newLast = null;
				queue = queue.firstBaseUpdate;
				if (null !== queue) {
					do {
						var clone = {
							lane: queue.lane,
							tag: queue.tag,
							payload: queue.payload,
							callback: null,
							next: null
						};
						null === newLast ? newFirst = newLast = clone : newLast = newLast.next = clone;
						queue = queue.next;
					} while (null !== queue);
					null === newLast ? newFirst = newLast = capturedUpdate : newLast = newLast.next = capturedUpdate;
				} else newFirst = newLast = capturedUpdate;
				queue = {
					baseState: current.baseState,
					firstBaseUpdate: newFirst,
					lastBaseUpdate: newLast,
					shared: current.shared,
					callbacks: current.callbacks
				};
				workInProgress.updateQueue = queue;
				return;
			}
			workInProgress = queue.lastBaseUpdate;
			null === workInProgress ? queue.firstBaseUpdate = capturedUpdate : workInProgress.next = capturedUpdate;
			queue.lastBaseUpdate = capturedUpdate;
		}
		var didReadFromEntangledAsyncAction = !1;
		function suspendIfUpdateReadFromEntangledAsyncAction() {
			if (didReadFromEntangledAsyncAction) {
				var entangledActionThenable = currentEntangledActionThenable;
				if (null !== entangledActionThenable) throw entangledActionThenable;
			}
		}
		function processUpdateQueue(workInProgress$jscomp$0, props, instance$jscomp$0, renderLanes) {
			didReadFromEntangledAsyncAction = !1;
			var queue = workInProgress$jscomp$0.updateQueue;
			hasForceUpdate = !1;
			var firstBaseUpdate = queue.firstBaseUpdate, lastBaseUpdate = queue.lastBaseUpdate, pendingQueue = queue.shared.pending;
			if (null !== pendingQueue) {
				queue.shared.pending = null;
				var lastPendingUpdate = pendingQueue, firstPendingUpdate = lastPendingUpdate.next;
				lastPendingUpdate.next = null;
				null === lastBaseUpdate ? firstBaseUpdate = firstPendingUpdate : lastBaseUpdate.next = firstPendingUpdate;
				lastBaseUpdate = lastPendingUpdate;
				var current = workInProgress$jscomp$0.alternate;
				null !== current && (current = current.updateQueue, pendingQueue = current.lastBaseUpdate, pendingQueue !== lastBaseUpdate && (null === pendingQueue ? current.firstBaseUpdate = firstPendingUpdate : pendingQueue.next = firstPendingUpdate, current.lastBaseUpdate = lastPendingUpdate));
			}
			if (null !== firstBaseUpdate) {
				var newState = queue.baseState;
				lastBaseUpdate = 0;
				current = firstPendingUpdate = lastPendingUpdate = null;
				pendingQueue = firstBaseUpdate;
				do {
					var updateLane = pendingQueue.lane & -536870913, isHiddenUpdate = updateLane !== pendingQueue.lane;
					if (isHiddenUpdate ? (workInProgressRootRenderLanes & updateLane) === updateLane : (renderLanes & updateLane) === updateLane) {
						0 !== updateLane && updateLane === currentEntangledLane && (didReadFromEntangledAsyncAction = !0);
						null !== current && (current = current.next = {
							lane: 0,
							tag: pendingQueue.tag,
							payload: pendingQueue.payload,
							callback: null,
							next: null
						});
						a: {
							var workInProgress = workInProgress$jscomp$0, update = pendingQueue;
							updateLane = props;
							var instance = instance$jscomp$0;
							switch (update.tag) {
								case 1:
									workInProgress = update.payload;
									if ("function" === typeof workInProgress) {
										newState = workInProgress.call(instance, newState, updateLane);
										break a;
									}
									newState = workInProgress;
									break a;
								case 3: workInProgress.flags = workInProgress.flags & -65537 | 128;
								case 0:
									workInProgress = update.payload;
									updateLane = "function" === typeof workInProgress ? workInProgress.call(instance, newState, updateLane) : workInProgress;
									if (null === updateLane || void 0 === updateLane) break a;
									newState = assign({}, newState, updateLane);
									break a;
								case 2: hasForceUpdate = !0;
							}
						}
						updateLane = pendingQueue.callback;
						null !== updateLane && (workInProgress$jscomp$0.flags |= 64, isHiddenUpdate && (workInProgress$jscomp$0.flags |= 8192), isHiddenUpdate = queue.callbacks, null === isHiddenUpdate ? queue.callbacks = [updateLane] : isHiddenUpdate.push(updateLane));
					} else isHiddenUpdate = {
						lane: updateLane,
						tag: pendingQueue.tag,
						payload: pendingQueue.payload,
						callback: pendingQueue.callback,
						next: null
					}, null === current ? (firstPendingUpdate = current = isHiddenUpdate, lastPendingUpdate = newState) : current = current.next = isHiddenUpdate, lastBaseUpdate |= updateLane;
					pendingQueue = pendingQueue.next;
					if (null === pendingQueue) if (pendingQueue = queue.shared.pending, null === pendingQueue) break;
					else isHiddenUpdate = pendingQueue, pendingQueue = isHiddenUpdate.next, isHiddenUpdate.next = null, queue.lastBaseUpdate = isHiddenUpdate, queue.shared.pending = null;
				} while (1);
				null === current && (lastPendingUpdate = newState);
				queue.baseState = lastPendingUpdate;
				queue.firstBaseUpdate = firstPendingUpdate;
				queue.lastBaseUpdate = current;
				null === firstBaseUpdate && (queue.shared.lanes = 0);
				workInProgressRootSkippedLanes |= lastBaseUpdate;
				workInProgress$jscomp$0.lanes = lastBaseUpdate;
				workInProgress$jscomp$0.memoizedState = newState;
			}
		}
		function callCallback(callback, context) {
			if ("function" !== typeof callback) throw Error(formatProdErrorMessage(191, callback));
			callback.call(context);
		}
		function commitCallbacks(updateQueue, context) {
			var callbacks = updateQueue.callbacks;
			if (null !== callbacks) for (updateQueue.callbacks = null, updateQueue = 0; updateQueue < callbacks.length; updateQueue++) callCallback(callbacks[updateQueue], context);
		}
		var currentTreeHiddenStackCursor = createCursor(null);
		var prevEntangledRenderLanesCursor = createCursor(0);
		function pushHiddenContext(fiber, context) {
			fiber = entangledRenderLanes;
			push(prevEntangledRenderLanesCursor, fiber);
			push(currentTreeHiddenStackCursor, context);
			entangledRenderLanes = fiber | context.baseLanes;
		}
		function reuseHiddenContextOnStack() {
			push(prevEntangledRenderLanesCursor, entangledRenderLanes);
			push(currentTreeHiddenStackCursor, currentTreeHiddenStackCursor.current);
		}
		function popHiddenContext() {
			entangledRenderLanes = prevEntangledRenderLanesCursor.current;
			pop(currentTreeHiddenStackCursor);
			pop(prevEntangledRenderLanesCursor);
		}
		var suspenseHandlerStackCursor = createCursor(null);
		var shellBoundary = null;
		function pushPrimaryTreeSuspenseHandler(handler) {
			var current = handler.alternate;
			push(suspenseStackCursor, suspenseStackCursor.current & 1);
			push(suspenseHandlerStackCursor, handler);
			null === shellBoundary && (null === current || null !== currentTreeHiddenStackCursor.current ? shellBoundary = handler : null !== current.memoizedState && (shellBoundary = handler));
		}
		function pushDehydratedActivitySuspenseHandler(fiber) {
			push(suspenseStackCursor, suspenseStackCursor.current);
			push(suspenseHandlerStackCursor, fiber);
			null === shellBoundary && (shellBoundary = fiber);
		}
		function pushOffscreenSuspenseHandler(fiber) {
			22 === fiber.tag ? (push(suspenseStackCursor, suspenseStackCursor.current), push(suspenseHandlerStackCursor, fiber), null === shellBoundary && (shellBoundary = fiber)) : reuseSuspenseHandlerOnStack();
		}
		function reuseSuspenseHandlerOnStack() {
			push(suspenseStackCursor, suspenseStackCursor.current);
			push(suspenseHandlerStackCursor, suspenseHandlerStackCursor.current);
		}
		function popSuspenseHandler(fiber) {
			pop(suspenseHandlerStackCursor);
			shellBoundary === fiber && (shellBoundary = null);
			pop(suspenseStackCursor);
		}
		var suspenseStackCursor = createCursor(0);
		function pushSuspenseListContext(fiber, newContext) {
			push(suspenseHandlerStackCursor, suspenseHandlerStackCursor.current);
			push(suspenseStackCursor, newContext);
		}
		function popSuspenseListContext(fiber) {
			pop(suspenseStackCursor);
			pop(suspenseHandlerStackCursor);
			shellBoundary === fiber && (shellBoundary = null);
		}
		function findFirstSuspended(row) {
			for (var node = row; null !== node;) {
				if (13 === node.tag) {
					var state = node.memoizedState;
					if (null !== state && (state = state.dehydrated, null === state || isSuspenseInstancePending(state) || isSuspenseInstanceFallback(state))) return node;
				} else if (19 === node.tag && "independent" !== node.memoizedProps.revealOrder) {
					if (0 !== (node.flags & 128)) return node;
				} else if (null !== node.child) {
					node.child.return = node;
					node = node.child;
					continue;
				}
				if (node === row) break;
				for (; null === node.sibling;) {
					if (null === node.return || node.return === row) return null;
					node = node.return;
				}
				node.sibling.return = node.return;
				node = node.sibling;
			}
			return null;
		}
		var renderLanes = 0;
		var currentlyRenderingFiber = null;
		var currentHook = null;
		var workInProgressHook = null;
		var didScheduleRenderPhaseUpdate = !1;
		var didScheduleRenderPhaseUpdateDuringThisPass = !1;
		var shouldDoubleInvokeUserFnsInHooksDEV = !1;
		var localIdCounter = 0;
		var thenableIndexCounter = 0;
		var thenableState = null;
		var globalClientIdCounter = 0;
		function throwInvalidHookError() {
			throw Error(formatProdErrorMessage(321));
		}
		function areHookInputsEqual(nextDeps, prevDeps) {
			if (null === prevDeps) return !1;
			for (var i = 0; i < prevDeps.length && i < nextDeps.length; i++) if (!objectIs(nextDeps[i], prevDeps[i])) return !1;
			return !0;
		}
		function renderWithHooks(current, workInProgress, Component, props, secondArg, nextRenderLanes) {
			renderLanes = nextRenderLanes;
			currentlyRenderingFiber = workInProgress;
			workInProgress.memoizedState = null;
			workInProgress.updateQueue = null;
			workInProgress.lanes = 0;
			ReactSharedInternals.H = null === current || null === current.memoizedState ? HooksDispatcherOnMount : HooksDispatcherOnUpdate;
			shouldDoubleInvokeUserFnsInHooksDEV = !1;
			nextRenderLanes = Component(props, secondArg);
			shouldDoubleInvokeUserFnsInHooksDEV = !1;
			didScheduleRenderPhaseUpdateDuringThisPass && (nextRenderLanes = renderWithHooksAgain(workInProgress, Component, props, secondArg));
			finishRenderingHooks(current);
			return nextRenderLanes;
		}
		function finishRenderingHooks(current) {
			ReactSharedInternals.H = ContextOnlyDispatcher;
			var didRenderTooFewHooks = null !== currentHook && null !== currentHook.next;
			renderLanes = 0;
			workInProgressHook = currentHook = currentlyRenderingFiber = null;
			didScheduleRenderPhaseUpdate = !1;
			thenableIndexCounter = 0;
			thenableState = null;
			if (didRenderTooFewHooks) throw Error(formatProdErrorMessage(300));
			null === current || didReceiveUpdate || (current = current.dependencies, null !== current && checkIfContextChanged(current) && (didReceiveUpdate = !0));
		}
		function renderWithHooksAgain(workInProgress, Component, props, secondArg) {
			currentlyRenderingFiber = workInProgress;
			var numberOfReRenders = 0;
			do {
				didScheduleRenderPhaseUpdateDuringThisPass && (thenableState = null);
				thenableIndexCounter = 0;
				didScheduleRenderPhaseUpdateDuringThisPass = !1;
				if (25 <= numberOfReRenders) throw Error(formatProdErrorMessage(301));
				numberOfReRenders += 1;
				workInProgressHook = currentHook = null;
				if (null != workInProgress.updateQueue) {
					var children = workInProgress.updateQueue;
					children.lastEffect = null;
					children.events = null;
					children.stores = null;
					null != children.memoCache && (children.memoCache.index = 0);
				}
				ReactSharedInternals.H = HooksDispatcherOnRerender;
				children = Component(props, secondArg);
			} while (didScheduleRenderPhaseUpdateDuringThisPass);
			return children;
		}
		function TransitionAwareHostComponent() {
			var dispatcher = ReactSharedInternals.H, maybeThenable = dispatcher.useState()[0];
			maybeThenable = "function" === typeof maybeThenable.then ? useThenable(maybeThenable) : maybeThenable;
			dispatcher = dispatcher.useState()[0];
			(null !== currentHook ? currentHook.memoizedState : null) !== dispatcher && (currentlyRenderingFiber.flags |= 1024);
			return maybeThenable;
		}
		function checkDidRenderIdHook() {
			var didRenderIdHook = 0 !== localIdCounter;
			localIdCounter = 0;
			return didRenderIdHook;
		}
		function bailoutHooks(current, workInProgress, lanes) {
			workInProgress.updateQueue = current.updateQueue;
			workInProgress.flags &= -2053;
			current.lanes &= ~lanes;
		}
		function resetHooksOnUnwind(workInProgress) {
			if (didScheduleRenderPhaseUpdate) {
				for (workInProgress = workInProgress.memoizedState; null !== workInProgress;) {
					var queue = workInProgress.queue;
					null !== queue && (queue.pending = null);
					workInProgress = workInProgress.next;
				}
				didScheduleRenderPhaseUpdate = !1;
			}
			renderLanes = 0;
			workInProgressHook = currentHook = currentlyRenderingFiber = null;
			didScheduleRenderPhaseUpdateDuringThisPass = !1;
			thenableIndexCounter = localIdCounter = 0;
			thenableState = null;
		}
		function mountWorkInProgressHook() {
			var hook = {
				memoizedState: null,
				baseState: null,
				baseQueue: null,
				queue: null,
				next: null
			};
			null === workInProgressHook ? currentlyRenderingFiber.memoizedState = workInProgressHook = hook : workInProgressHook = workInProgressHook.next = hook;
			return workInProgressHook;
		}
		function updateWorkInProgressHook() {
			if (null === currentHook) {
				var nextCurrentHook = currentlyRenderingFiber.alternate;
				nextCurrentHook = null !== nextCurrentHook ? nextCurrentHook.memoizedState : null;
			} else nextCurrentHook = currentHook.next;
			var nextWorkInProgressHook = null === workInProgressHook ? currentlyRenderingFiber.memoizedState : workInProgressHook.next;
			if (null !== nextWorkInProgressHook) workInProgressHook = nextWorkInProgressHook, currentHook = nextCurrentHook;
			else {
				if (null === nextCurrentHook) {
					if (null === currentlyRenderingFiber.alternate) throw Error(formatProdErrorMessage(467));
					throw Error(formatProdErrorMessage(310));
				}
				currentHook = nextCurrentHook;
				nextCurrentHook = {
					memoizedState: currentHook.memoizedState,
					baseState: currentHook.baseState,
					baseQueue: currentHook.baseQueue,
					queue: currentHook.queue,
					next: null
				};
				null === workInProgressHook ? currentlyRenderingFiber.memoizedState = workInProgressHook = nextCurrentHook : workInProgressHook = workInProgressHook.next = nextCurrentHook;
			}
			return workInProgressHook;
		}
		function createFunctionComponentUpdateQueue() {
			return {
				lastEffect: null,
				events: null,
				stores: null,
				memoCache: null
			};
		}
		function useThenable(thenable) {
			var index = thenableIndexCounter;
			thenableIndexCounter += 1;
			null === thenableState && (thenableState = []);
			thenable = trackUsedThenable(thenableState, thenable, index);
			index = currentlyRenderingFiber;
			null === (null === workInProgressHook ? index.memoizedState : workInProgressHook.next) && (index = index.alternate, ReactSharedInternals.H = null === index || null === index.memoizedState ? HooksDispatcherOnMount : HooksDispatcherOnUpdate);
			return thenable;
		}
		function use(usable) {
			if (null !== usable && "object" === typeof usable) {
				if ("function" === typeof usable.then) return useThenable(usable);
				if (usable.$$typeof === REACT_RECOVERABLE_TYPE) return;
				if (usable.$$typeof === REACT_CONTEXT_TYPE) return readContext(usable);
			}
			throw Error(formatProdErrorMessage(438, String(usable)));
		}
		function useMemoCache(size) {
			var memoCache = null, updateQueue = currentlyRenderingFiber.updateQueue;
			null !== updateQueue && (memoCache = updateQueue.memoCache);
			if (null == memoCache) {
				var current = currentlyRenderingFiber.alternate;
				null !== current && (current = current.updateQueue, null !== current && (current = current.memoCache, null != current && (memoCache = {
					data: current.data.map(function(array) {
						return array.slice();
					}),
					index: 0
				})));
			}
			memoCache ??= {
				data: [],
				index: 0
			};
			null === updateQueue && (updateQueue = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = updateQueue);
			updateQueue.memoCache = memoCache;
			updateQueue = memoCache.data[memoCache.index];
			if (void 0 === updateQueue) for (updateQueue = memoCache.data[memoCache.index] = Array(size), current = 0; current < size; current++) updateQueue[current] = REACT_MEMO_CACHE_SENTINEL;
			memoCache.index++;
			return updateQueue;
		}
		function basicStateReducer(state, action) {
			return "function" === typeof action ? action(state) : action;
		}
		function updateReducer(reducer) {
			return updateReducerImpl(updateWorkInProgressHook(), currentHook, reducer);
		}
		function updateReducerImpl(hook, current, reducer) {
			var queue = hook.queue;
			if (null === queue) throw Error(formatProdErrorMessage(311));
			queue.lastRenderedReducer = reducer;
			var baseQueue = hook.baseQueue, pendingQueue = queue.pending;
			if (null !== pendingQueue) {
				if (null !== baseQueue) {
					var baseFirst = baseQueue.next;
					baseQueue.next = pendingQueue.next;
					pendingQueue.next = baseFirst;
				}
				current.baseQueue = baseQueue = pendingQueue;
				queue.pending = null;
			}
			pendingQueue = hook.baseState;
			if (null === baseQueue) hook.memoizedState = pendingQueue;
			else {
				current = baseQueue.next;
				var newBaseQueueFirst = baseFirst = null, newBaseQueueLast = null, update = current, didReadFromEntangledAsyncAction$64 = !1;
				do {
					var updateLane = update.lane & -536870913;
					if (updateLane !== update.lane ? (workInProgressRootRenderLanes & updateLane) === updateLane : (renderLanes & updateLane) === updateLane) {
						var revertLane = update.revertLane;
						if (0 === revertLane) null !== newBaseQueueLast && (newBaseQueueLast = newBaseQueueLast.next = {
							lane: 0,
							revertLane: 0,
							gesture: null,
							action: update.action,
							hasEagerState: update.hasEagerState,
							eagerState: update.eagerState,
							next: null
						}), updateLane === currentEntangledLane && (didReadFromEntangledAsyncAction$64 = !0);
						else if ((renderLanes & revertLane) === revertLane) {
							update = update.next;
							revertLane === currentEntangledLane && (didReadFromEntangledAsyncAction$64 = !0);
							continue;
						} else updateLane = {
							lane: 0,
							revertLane: update.revertLane,
							gesture: null,
							action: update.action,
							hasEagerState: update.hasEagerState,
							eagerState: update.eagerState,
							next: null
						}, null === newBaseQueueLast ? (newBaseQueueFirst = newBaseQueueLast = updateLane, baseFirst = pendingQueue) : newBaseQueueLast = newBaseQueueLast.next = updateLane, currentlyRenderingFiber.lanes |= revertLane, workInProgressRootSkippedLanes |= revertLane;
						updateLane = update.action;
						shouldDoubleInvokeUserFnsInHooksDEV && reducer(pendingQueue, updateLane);
						pendingQueue = update.hasEagerState ? update.eagerState : reducer(pendingQueue, updateLane);
					} else revertLane = {
						lane: updateLane,
						revertLane: update.revertLane,
						gesture: update.gesture,
						action: update.action,
						hasEagerState: update.hasEagerState,
						eagerState: update.eagerState,
						next: null
					}, null === newBaseQueueLast ? (newBaseQueueFirst = newBaseQueueLast = revertLane, baseFirst = pendingQueue) : newBaseQueueLast = newBaseQueueLast.next = revertLane, currentlyRenderingFiber.lanes |= updateLane, workInProgressRootSkippedLanes |= updateLane;
					update = update.next;
				} while (null !== update && update !== current);
				null === newBaseQueueLast ? baseFirst = pendingQueue : newBaseQueueLast.next = newBaseQueueFirst;
				if (!objectIs(pendingQueue, hook.memoizedState) && (didReceiveUpdate = !0, didReadFromEntangledAsyncAction$64 && (reducer = currentEntangledActionThenable, null !== reducer))) throw reducer;
				hook.memoizedState = pendingQueue;
				hook.baseState = baseFirst;
				hook.baseQueue = newBaseQueueLast;
				queue.lastRenderedState = pendingQueue;
			}
			null === baseQueue && (queue.lanes = 0);
			return [hook.memoizedState, queue.dispatch];
		}
		function rerenderReducer(reducer) {
			var hook = updateWorkInProgressHook(), queue = hook.queue;
			if (null === queue) throw Error(formatProdErrorMessage(311));
			queue.lastRenderedReducer = reducer;
			var dispatch = queue.dispatch, lastRenderPhaseUpdate = queue.pending, newState = hook.memoizedState;
			if (null !== lastRenderPhaseUpdate) {
				queue.pending = null;
				var update = lastRenderPhaseUpdate = lastRenderPhaseUpdate.next;
				do
					newState = reducer(newState, update.action), update = update.next;
				while (update !== lastRenderPhaseUpdate);
				objectIs(newState, hook.memoizedState) || (didReceiveUpdate = !0);
				hook.memoizedState = newState;
				null === hook.baseQueue && (hook.baseState = newState);
				queue.lastRenderedState = newState;
			}
			return [newState, dispatch];
		}
		function updateSyncExternalStore(subscribe, getSnapshot, getServerSnapshot) {
			var fiber = currentlyRenderingFiber, hook = updateWorkInProgressHook(), isHydrating$jscomp$0 = isHydrating;
			if (isHydrating$jscomp$0) {
				if (void 0 === getServerSnapshot) throw Error(formatProdErrorMessage(407));
				getServerSnapshot = getServerSnapshot();
			} else getServerSnapshot = getSnapshot();
			var snapshotChanged = !objectIs((currentHook || hook).memoizedState, getServerSnapshot);
			snapshotChanged && (hook.memoizedState = getServerSnapshot, didReceiveUpdate = !0);
			hook = hook.queue;
			updateEffect(subscribeToStore.bind(null, fiber, hook, subscribe), [subscribe]);
			subscribe = hook.getSnapshot !== getSnapshot || snapshotChanged || null !== workInProgressHook && 0 !== (workInProgressHook.memoizedState.tag & 1);
			pushSimpleEffect(subscribe ? 9 : 8, { destroy: void 0 }, updateStoreInstance.bind(null, fiber, hook, getServerSnapshot, getSnapshot), null);
			if (subscribe) {
				fiber.flags |= 2048;
				if (null === workInProgressRoot) throw Error(formatProdErrorMessage(349));
				isHydrating$jscomp$0 || 0 !== (renderLanes & 127) || pushStoreConsistencyCheck(fiber, getSnapshot, getServerSnapshot);
			}
			return getServerSnapshot;
		}
		function pushStoreConsistencyCheck(fiber, getSnapshot, renderedSnapshot) {
			fiber.flags |= 16384;
			fiber = {
				getSnapshot,
				value: renderedSnapshot
			};
			getSnapshot = currentlyRenderingFiber.updateQueue;
			null === getSnapshot ? (getSnapshot = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = getSnapshot, getSnapshot.stores = [fiber]) : (renderedSnapshot = getSnapshot.stores, null === renderedSnapshot ? getSnapshot.stores = [fiber] : renderedSnapshot.push(fiber));
		}
		function updateStoreInstance(fiber, inst, nextSnapshot, getSnapshot) {
			inst.value = nextSnapshot;
			inst.getSnapshot = getSnapshot;
			checkIfSnapshotChanged(inst) && forceStoreRerender(fiber);
		}
		function subscribeToStore(fiber, inst, subscribe) {
			return subscribe(function() {
				checkIfSnapshotChanged(inst) && forceStoreRerender(fiber);
			});
		}
		function checkIfSnapshotChanged(inst) {
			var latestGetSnapshot = inst.getSnapshot;
			inst = inst.value;
			try {
				var nextValue = latestGetSnapshot();
				return !objectIs(inst, nextValue);
			} catch (error) {
				return !0;
			}
		}
		function forceStoreRerender(fiber) {
			var root = enqueueConcurrentRenderForLane(fiber, 2);
			null !== root && scheduleUpdateOnFiber(root, fiber, 2);
		}
		function mountStateImpl(initialState) {
			var hook = mountWorkInProgressHook();
			if ("function" === typeof initialState) {
				var initialStateInitializer = initialState;
				initialState = initialStateInitializer();
				if (shouldDoubleInvokeUserFnsInHooksDEV) {
					setIsStrictModeForDevtools(!0);
					try {
						initialStateInitializer();
					} finally {
						setIsStrictModeForDevtools(!1);
					}
				}
			}
			hook.memoizedState = hook.baseState = initialState;
			hook.queue = {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: basicStateReducer,
				lastRenderedState: initialState
			};
			return hook;
		}
		function updateOptimisticImpl(hook, current, passthrough, reducer) {
			hook.baseState = passthrough;
			return updateReducerImpl(hook, currentHook, "function" === typeof reducer ? reducer : basicStateReducer);
		}
		function dispatchActionState(fiber, actionQueue, setPendingState, setState, payload) {
			if (isRenderPhaseUpdate(fiber)) throw Error(formatProdErrorMessage(485));
			fiber = actionQueue.action;
			if (null !== fiber) {
				var actionNode = {
					payload,
					action: fiber,
					next: null,
					isTransition: !0,
					status: "pending",
					value: null,
					reason: null,
					listeners: [],
					then: function(listener) {
						actionNode.listeners.push(listener);
					}
				};
				null !== ReactSharedInternals.T ? setPendingState(!0) : actionNode.isTransition = !1;
				setState(actionNode);
				setPendingState = actionQueue.pending;
				null === setPendingState ? (actionNode.next = actionQueue.pending = actionNode, runActionStateAction(actionQueue, actionNode)) : (actionNode.next = setPendingState.next, actionQueue.pending = setPendingState.next = actionNode);
			}
		}
		function runActionStateAction(actionQueue, node) {
			var action = node.action, payload = node.payload, prevState = actionQueue.state;
			if (node.isTransition) {
				var prevTransition = ReactSharedInternals.T, currentTransition = {};
				currentTransition.types = null !== prevTransition ? prevTransition.types : null;
				ReactSharedInternals.T = currentTransition;
				try {
					var returnValue = action(prevState, payload), onStartTransitionFinish = ReactSharedInternals.S;
					null !== onStartTransitionFinish && onStartTransitionFinish(currentTransition, returnValue);
					handleActionReturnValue(actionQueue, node, returnValue);
				} catch (error) {
					onActionError(actionQueue, node, error);
				} finally {
					null !== prevTransition && null !== currentTransition.types && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
				}
			} else try {
				prevTransition = action(prevState, payload), handleActionReturnValue(actionQueue, node, prevTransition);
			} catch (error$70) {
				onActionError(actionQueue, node, error$70);
			}
		}
		function handleActionReturnValue(actionQueue, node, returnValue) {
			null !== returnValue && "object" === typeof returnValue && "function" === typeof returnValue.then ? returnValue.then(function(nextState) {
				onActionSuccess(actionQueue, node, nextState);
			}, function(error) {
				return onActionError(actionQueue, node, error);
			}) : onActionSuccess(actionQueue, node, returnValue);
		}
		function onActionSuccess(actionQueue, actionNode, nextState) {
			actionNode.status = "fulfilled";
			actionNode.value = nextState;
			notifyActionListeners(actionNode);
			actionQueue.state = nextState;
			actionNode = actionQueue.pending;
			null !== actionNode && (nextState = actionNode.next, nextState === actionNode ? actionQueue.pending = null : (nextState = nextState.next, actionNode.next = nextState, runActionStateAction(actionQueue, nextState)));
		}
		function onActionError(actionQueue, actionNode, error) {
			var last = actionQueue.pending;
			actionQueue.pending = null;
			if (null !== last) {
				last = last.next;
				do
					actionNode.status = "rejected", actionNode.reason = error, notifyActionListeners(actionNode), actionNode = actionNode.next;
				while (actionNode !== last);
			}
			actionQueue.action = null;
		}
		function notifyActionListeners(actionNode) {
			actionNode = actionNode.listeners;
			for (var i = 0; i < actionNode.length; i++) (0, actionNode[i])();
		}
		function actionStateReducer(oldState, newState) {
			return newState;
		}
		function mountActionState(action, initialStateProp) {
			if (isHydrating) {
				var ssrFormState = workInProgressRoot.formState;
				if (null !== ssrFormState) {
					a: {
						var JSCompiler_inline_result = currentlyRenderingFiber;
						if (isHydrating) {
							if (nextHydratableInstance) {
								b: {
									var JSCompiler_inline_result$jscomp$0 = nextHydratableInstance;
									for (var inRootOrSingleton = rootOrSingletonContext; 8 !== JSCompiler_inline_result$jscomp$0.nodeType;) {
										if (!inRootOrSingleton) {
											JSCompiler_inline_result$jscomp$0 = null;
											break b;
										}
										JSCompiler_inline_result$jscomp$0 = getNextHydratable(JSCompiler_inline_result$jscomp$0.nextSibling);
										if (null === JSCompiler_inline_result$jscomp$0) {
											JSCompiler_inline_result$jscomp$0 = null;
											break b;
										}
									}
									inRootOrSingleton = JSCompiler_inline_result$jscomp$0.data;
									JSCompiler_inline_result$jscomp$0 = "F!" === inRootOrSingleton || "F" === inRootOrSingleton ? JSCompiler_inline_result$jscomp$0 : null;
								}
								if (JSCompiler_inline_result$jscomp$0) {
									nextHydratableInstance = getNextHydratable(JSCompiler_inline_result$jscomp$0.nextSibling);
									JSCompiler_inline_result = "F!" === JSCompiler_inline_result$jscomp$0.data;
									break a;
								}
							}
							throwOnHydrationMismatch(JSCompiler_inline_result);
						}
						JSCompiler_inline_result = !1;
					}
					JSCompiler_inline_result && (initialStateProp = ssrFormState[0]);
				}
			}
			ssrFormState = mountWorkInProgressHook();
			ssrFormState.memoizedState = ssrFormState.baseState = initialStateProp;
			JSCompiler_inline_result = {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: actionStateReducer,
				lastRenderedState: initialStateProp
			};
			ssrFormState.queue = JSCompiler_inline_result;
			ssrFormState = dispatchSetState.bind(null, currentlyRenderingFiber, JSCompiler_inline_result);
			JSCompiler_inline_result.dispatch = ssrFormState;
			JSCompiler_inline_result = mountStateImpl(!1);
			inRootOrSingleton = dispatchOptimisticSetState.bind(null, currentlyRenderingFiber, !1, JSCompiler_inline_result.queue);
			JSCompiler_inline_result = mountWorkInProgressHook();
			JSCompiler_inline_result$jscomp$0 = {
				state: initialStateProp,
				dispatch: null,
				action,
				pending: null
			};
			JSCompiler_inline_result.queue = JSCompiler_inline_result$jscomp$0;
			ssrFormState = dispatchActionState.bind(null, currentlyRenderingFiber, JSCompiler_inline_result$jscomp$0, inRootOrSingleton, ssrFormState);
			JSCompiler_inline_result$jscomp$0.dispatch = ssrFormState;
			JSCompiler_inline_result.memoizedState = action;
			return [
				initialStateProp,
				ssrFormState,
				!1
			];
		}
		function updateActionState(action) {
			return updateActionStateImpl(updateWorkInProgressHook(), currentHook, action);
		}
		function updateActionStateImpl(stateHook, currentStateHook, action) {
			currentStateHook = updateReducerImpl(stateHook, currentStateHook, actionStateReducer)[0];
			stateHook = updateReducer(basicStateReducer)[0];
			if ("object" === typeof currentStateHook && null !== currentStateHook && "function" === typeof currentStateHook.then) try {
				var state = useThenable(currentStateHook);
			} catch (x) {
				if (x === SuspenseException) throw SuspenseActionException;
				throw x;
			}
			else state = currentStateHook;
			currentStateHook = updateWorkInProgressHook();
			var actionQueue = currentStateHook.queue, dispatch = actionQueue.dispatch;
			action !== currentStateHook.memoizedState && (currentlyRenderingFiber.flags |= 2048, pushSimpleEffect(9, { destroy: void 0 }, actionStateActionEffect.bind(null, actionQueue, action), null));
			return [
				state,
				dispatch,
				stateHook
			];
		}
		function actionStateActionEffect(actionQueue, action) {
			actionQueue.action = action;
		}
		function rerenderActionState(action) {
			var stateHook = updateWorkInProgressHook(), currentStateHook = currentHook;
			if (null !== currentStateHook) return updateActionStateImpl(stateHook, currentStateHook, action);
			updateWorkInProgressHook();
			stateHook = stateHook.memoizedState;
			currentStateHook = updateWorkInProgressHook();
			var dispatch = currentStateHook.queue.dispatch;
			currentStateHook.memoizedState = action;
			return [
				stateHook,
				dispatch,
				!1
			];
		}
		function pushSimpleEffect(tag, inst, create, deps) {
			tag = {
				tag,
				create,
				deps,
				inst,
				next: null
			};
			inst = currentlyRenderingFiber.updateQueue;
			null === inst && (inst = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = inst);
			create = inst.lastEffect;
			null === create ? inst.lastEffect = tag.next = tag : (deps = create.next, create.next = tag, tag.next = deps, inst.lastEffect = tag);
			return tag;
		}
		function updateRef() {
			return updateWorkInProgressHook().memoizedState;
		}
		function mountEffectImpl(fiberFlags, hookFlags, create, deps) {
			var hook = mountWorkInProgressHook();
			currentlyRenderingFiber.flags |= fiberFlags;
			hook.memoizedState = pushSimpleEffect(1 | hookFlags, { destroy: void 0 }, create, void 0 === deps ? null : deps);
		}
		function updateEffectImpl(fiberFlags, hookFlags, create, deps) {
			var hook = updateWorkInProgressHook();
			deps = void 0 === deps ? null : deps;
			var inst = hook.memoizedState.inst;
			null !== currentHook && null !== deps && areHookInputsEqual(deps, currentHook.memoizedState.deps) ? hook.memoizedState = pushSimpleEffect(hookFlags, inst, create, deps) : (currentlyRenderingFiber.flags |= fiberFlags, hook.memoizedState = pushSimpleEffect(1 | hookFlags, inst, create, deps));
		}
		function mountEffect(create, deps) {
			mountEffectImpl(8390656, 8, create, deps);
		}
		function updateEffect(create, deps) {
			updateEffectImpl(2048, 8, create, deps);
		}
		function useEffectEventImpl(payload) {
			currentlyRenderingFiber.flags |= 4;
			var componentUpdateQueue = currentlyRenderingFiber.updateQueue;
			if (null === componentUpdateQueue) componentUpdateQueue = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = componentUpdateQueue, componentUpdateQueue.events = [payload];
			else {
				var events = componentUpdateQueue.events;
				null === events ? componentUpdateQueue.events = [payload] : events.push(payload);
			}
		}
		function updateEvent(callback) {
			var ref = updateWorkInProgressHook().memoizedState;
			useEffectEventImpl({
				ref,
				nextImpl: callback
			});
			return function() {
				if (0 !== (executionContext & 2)) throw Error(formatProdErrorMessage(440));
				return ref.impl.apply(void 0, arguments);
			};
		}
		function updateInsertionEffect(create, deps) {
			return updateEffectImpl(4, 2, create, deps);
		}
		function updateLayoutEffect(create, deps) {
			return updateEffectImpl(4, 4, create, deps);
		}
		function imperativeHandleEffect(create, ref) {
			if ("function" === typeof ref) {
				create = create();
				var refCleanup = ref(create);
				return function() {
					"function" === typeof refCleanup ? refCleanup() : ref(null);
				};
			}
			if (null !== ref && void 0 !== ref) return create = create(), ref.current = create, function() {
				ref.current = null;
			};
		}
		function updateImperativeHandle(ref, create, deps) {
			deps = null !== deps && void 0 !== deps ? deps.concat([ref]) : null;
			updateEffectImpl(4, 4, imperativeHandleEffect.bind(null, create, ref), deps);
		}
		function mountDebugValue() {}
		function updateCallback(callback, deps) {
			var hook = updateWorkInProgressHook();
			deps = void 0 === deps ? null : deps;
			var prevState = hook.memoizedState;
			if (null !== deps && areHookInputsEqual(deps, prevState[1])) return prevState[0];
			hook.memoizedState = [callback, deps];
			return callback;
		}
		function updateMemo(nextCreate, deps) {
			var hook = updateWorkInProgressHook();
			deps = void 0 === deps ? null : deps;
			var prevState = hook.memoizedState;
			if (null !== deps && areHookInputsEqual(deps, prevState[1])) return prevState[0];
			prevState = nextCreate();
			if (shouldDoubleInvokeUserFnsInHooksDEV) {
				setIsStrictModeForDevtools(!0);
				try {
					nextCreate();
				} finally {
					setIsStrictModeForDevtools(!1);
				}
			}
			hook.memoizedState = [prevState, deps];
			return prevState;
		}
		function mountDeferredValueImpl(hook, value, initialValue) {
			if (void 0 === initialValue || 0 !== (renderLanes & 1073741824) && 0 === (workInProgressRootRenderLanes & 261930)) return hook.memoizedState = value;
			hook.memoizedState = initialValue;
			hook = requestDeferredLane();
			currentlyRenderingFiber.lanes |= hook;
			workInProgressRootSkippedLanes |= hook;
			return initialValue;
		}
		function updateDeferredValueImpl(hook, prevValue, value, initialValue) {
			if (objectIs(value, prevValue)) return value;
			if (null !== currentTreeHiddenStackCursor.current) return hook = mountDeferredValueImpl(hook, value, initialValue), objectIs(hook, prevValue) || (didReceiveUpdate = !0), hook;
			if (0 === (renderLanes & 106) || 0 !== (renderLanes & 1073741824) && 0 === (workInProgressRootRenderLanes & 261930)) return didReceiveUpdate = !0, hook.memoizedState = value;
			hook = requestDeferredLane();
			currentlyRenderingFiber.lanes |= hook;
			workInProgressRootSkippedLanes |= hook;
			return prevValue;
		}
		function startTransition(fiber, queue, pendingState, finishedState, callback) {
			var previousPriority = ReactDOMSharedInternals.p;
			ReactDOMSharedInternals.p = 0 !== previousPriority && 8 > previousPriority ? previousPriority : 8;
			var prevTransition = ReactSharedInternals.T, currentTransition = {};
			currentTransition.types = null !== prevTransition ? prevTransition.types : null;
			ReactSharedInternals.T = currentTransition;
			dispatchOptimisticSetState(fiber, !1, queue, pendingState);
			try {
				var returnValue = callback(), onStartTransitionFinish = ReactSharedInternals.S;
				null !== onStartTransitionFinish && onStartTransitionFinish(currentTransition, returnValue);
				if (null !== returnValue && "object" === typeof returnValue && "function" === typeof returnValue.then) dispatchSetStateInternal(fiber, queue, chainThenableValue(returnValue, finishedState), requestUpdateLane(fiber));
				else dispatchSetStateInternal(fiber, queue, finishedState, requestUpdateLane(fiber));
			} catch (error) {
				dispatchSetStateInternal(fiber, queue, {
					then: function() {},
					status: "rejected",
					reason: error
				}, requestUpdateLane());
			} finally {
				ReactDOMSharedInternals.p = previousPriority, null !== prevTransition && null !== currentTransition.types && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
			}
		}
		function noop() {}
		function startHostTransition(formFiber, pendingState, action, formData) {
			if (5 !== formFiber.tag) throw Error(formatProdErrorMessage(476));
			var queue = ensureFormComponentIsStateful(formFiber).queue;
			startTransition(formFiber, queue, pendingState, sharedNotPendingObject, null === action ? noop : function() {
				requestFormReset$1(formFiber);
				return action(formData);
			});
		}
		function ensureFormComponentIsStateful(formFiber) {
			var existingStateHook = formFiber.memoizedState;
			if (null !== existingStateHook) return existingStateHook;
			existingStateHook = {
				memoizedState: sharedNotPendingObject,
				baseState: sharedNotPendingObject,
				baseQueue: null,
				queue: {
					pending: null,
					lanes: 0,
					dispatch: null,
					lastRenderedReducer: basicStateReducer,
					lastRenderedState: sharedNotPendingObject
				},
				next: null
			};
			var initialResetState = {};
			existingStateHook.next = {
				memoizedState: initialResetState,
				baseState: initialResetState,
				baseQueue: null,
				queue: {
					pending: null,
					lanes: 0,
					dispatch: null,
					lastRenderedReducer: basicStateReducer,
					lastRenderedState: initialResetState
				},
				next: null
			};
			formFiber.memoizedState = existingStateHook;
			formFiber = formFiber.alternate;
			null !== formFiber && (formFiber.memoizedState = existingStateHook);
			return existingStateHook;
		}
		function requestFormReset$1(formFiber) {
			var stateHook = ensureFormComponentIsStateful(formFiber);
			null === stateHook.next && (stateHook = formFiber.alternate.memoizedState);
			dispatchSetStateInternal(formFiber, stateHook.next.queue, {}, requestUpdateLane());
		}
		function useHostTransitionStatus() {
			return readContext(HostTransitionContext);
		}
		function updateId() {
			return updateWorkInProgressHook().memoizedState;
		}
		function updateRefresh() {
			return updateWorkInProgressHook().memoizedState;
		}
		function refreshCache(fiber) {
			for (var provider = fiber.return; null !== provider;) {
				switch (provider.tag) {
					case 24:
					case 3:
						var lane = requestUpdateLane();
						fiber = createUpdate(lane);
						var root$73 = enqueueUpdate(provider, fiber, lane);
						null !== root$73 && (scheduleUpdateOnFiber(root$73, provider, lane), entangleTransitions(root$73, provider, lane));
						provider = { cache: createCache() };
						fiber.payload = provider;
						return;
				}
				provider = provider.return;
			}
		}
		function dispatchReducerAction(fiber, queue, action) {
			var lane = requestUpdateLane();
			action = {
				lane,
				revertLane: 0,
				gesture: null,
				action,
				hasEagerState: !1,
				eagerState: null,
				next: null
			};
			isRenderPhaseUpdate(fiber) ? enqueueRenderPhaseUpdate(queue, action) : (action = enqueueConcurrentHookUpdate(fiber, queue, action, lane), null !== action && (scheduleUpdateOnFiber(action, fiber, lane), entangleTransitionUpdate(action, queue, lane)));
		}
		function dispatchSetState(fiber, queue, action) {
			dispatchSetStateInternal(fiber, queue, action, requestUpdateLane());
		}
		function dispatchSetStateInternal(fiber, queue, action, lane) {
			var update = {
				lane,
				revertLane: 0,
				gesture: null,
				action,
				hasEagerState: !1,
				eagerState: null,
				next: null
			};
			if (isRenderPhaseUpdate(fiber)) enqueueRenderPhaseUpdate(queue, update);
			else {
				var alternate = fiber.alternate;
				if (0 === fiber.lanes && (null === alternate || 0 === alternate.lanes) && (alternate = queue.lastRenderedReducer, null !== alternate)) try {
					var currentState = queue.lastRenderedState, eagerState = alternate(currentState, action);
					update.hasEagerState = !0;
					update.eagerState = eagerState;
					if (objectIs(eagerState, currentState)) return enqueueUpdate$1(fiber, queue, update, 0), null === workInProgressRoot && finishQueueingConcurrentUpdates(), !1;
				} catch (error) {}
				action = enqueueConcurrentHookUpdate(fiber, queue, update, lane);
				if (null !== action) return scheduleUpdateOnFiber(action, fiber, lane), entangleTransitionUpdate(action, queue, lane), !0;
			}
			return !1;
		}
		function dispatchOptimisticSetState(fiber, throwIfDuringRender, queue, action) {
			action = {
				lane: 2,
				revertLane: requestTransitionLane(),
				gesture: null,
				action,
				hasEagerState: !1,
				eagerState: null,
				next: null
			};
			if (isRenderPhaseUpdate(fiber)) {
				if (throwIfDuringRender) throw Error(formatProdErrorMessage(479));
			} else throwIfDuringRender = enqueueConcurrentHookUpdate(fiber, queue, action, 2), null !== throwIfDuringRender && scheduleUpdateOnFiber(throwIfDuringRender, fiber, 2);
		}
		function isRenderPhaseUpdate(fiber) {
			var alternate = fiber.alternate;
			return fiber === currentlyRenderingFiber || null !== alternate && alternate === currentlyRenderingFiber;
		}
		function enqueueRenderPhaseUpdate(queue, update) {
			didScheduleRenderPhaseUpdateDuringThisPass = didScheduleRenderPhaseUpdate = !0;
			var pending = queue.pending;
			null === pending ? update.next = update : (update.next = pending.next, pending.next = update);
			queue.pending = update;
		}
		function entangleTransitionUpdate(root, queue, lane) {
			if (0 !== (lane & 4194048)) {
				var queueLanes = queue.lanes;
				queueLanes &= root.pendingLanes;
				lane |= queueLanes;
				queue.lanes = lane;
				markRootEntangled(root, lane);
			}
		}
		var ContextOnlyDispatcher = {
			readContext,
			use,
			useCallback: throwInvalidHookError,
			useContext: throwInvalidHookError,
			useEffect: throwInvalidHookError,
			useImperativeHandle: throwInvalidHookError,
			useLayoutEffect: throwInvalidHookError,
			useInsertionEffect: throwInvalidHookError,
			useMemo: throwInvalidHookError,
			useReducer: throwInvalidHookError,
			useRef: throwInvalidHookError,
			useState: throwInvalidHookError,
			useDebugValue: throwInvalidHookError,
			useDeferredValue: throwInvalidHookError,
			useTransition: throwInvalidHookError,
			useSyncExternalStore: throwInvalidHookError,
			useId: throwInvalidHookError,
			useHostTransitionStatus: throwInvalidHookError,
			useFormState: throwInvalidHookError,
			useActionState: throwInvalidHookError,
			useOptimistic: throwInvalidHookError,
			useMemoCache: throwInvalidHookError,
			useCacheRefresh: throwInvalidHookError,
			useEffectEvent: throwInvalidHookError
		};
		var HooksDispatcherOnMount = {
			readContext,
			use,
			useCallback: function(callback, deps) {
				mountWorkInProgressHook().memoizedState = [callback, void 0 === deps ? null : deps];
				return callback;
			},
			useContext: readContext,
			useEffect: mountEffect,
			useImperativeHandle: function(ref, create, deps) {
				deps = null !== deps && void 0 !== deps ? deps.concat([ref]) : null;
				mountEffectImpl(4194308, 4, imperativeHandleEffect.bind(null, create, ref), deps);
			},
			useLayoutEffect: function(create, deps) {
				return mountEffectImpl(4194308, 4, create, deps);
			},
			useInsertionEffect: function(create, deps) {
				mountEffectImpl(4, 2, create, deps);
			},
			useMemo: function(nextCreate, deps) {
				var hook = mountWorkInProgressHook();
				deps = void 0 === deps ? null : deps;
				var nextValue = nextCreate();
				if (shouldDoubleInvokeUserFnsInHooksDEV) {
					setIsStrictModeForDevtools(!0);
					try {
						nextCreate();
					} finally {
						setIsStrictModeForDevtools(!1);
					}
				}
				hook.memoizedState = [nextValue, deps];
				return nextValue;
			},
			useReducer: function(reducer, initialArg, init) {
				var hook = mountWorkInProgressHook();
				if (void 0 !== init) {
					var initialState = init(initialArg);
					if (shouldDoubleInvokeUserFnsInHooksDEV) {
						setIsStrictModeForDevtools(!0);
						try {
							init(initialArg);
						} finally {
							setIsStrictModeForDevtools(!1);
						}
					}
				} else initialState = initialArg;
				hook.memoizedState = hook.baseState = initialState;
				reducer = {
					pending: null,
					lanes: 0,
					dispatch: null,
					lastRenderedReducer: reducer,
					lastRenderedState: initialState
				};
				hook.queue = reducer;
				reducer = reducer.dispatch = dispatchReducerAction.bind(null, currentlyRenderingFiber, reducer);
				return [hook.memoizedState, reducer];
			},
			useRef: function(initialValue) {
				var hook = mountWorkInProgressHook();
				initialValue = { current: initialValue };
				return hook.memoizedState = initialValue;
			},
			useState: function(initialState) {
				initialState = mountStateImpl(initialState);
				var queue = initialState.queue, dispatch = dispatchSetState.bind(null, currentlyRenderingFiber, queue);
				queue.dispatch = dispatch;
				return [initialState.memoizedState, dispatch];
			},
			useDebugValue: mountDebugValue,
			useDeferredValue: function(value, initialValue) {
				return mountDeferredValueImpl(mountWorkInProgressHook(), value, initialValue);
			},
			useTransition: function() {
				var stateHook = mountStateImpl(!1);
				stateHook = startTransition.bind(null, currentlyRenderingFiber, stateHook.queue, !0, !1);
				mountWorkInProgressHook().memoizedState = stateHook;
				return [!1, stateHook];
			},
			useSyncExternalStore: function(subscribe, getSnapshot, getServerSnapshot) {
				var fiber = currentlyRenderingFiber, hook = mountWorkInProgressHook();
				if (isHydrating) {
					if (void 0 === getServerSnapshot) throw Error(formatProdErrorMessage(407));
					getServerSnapshot = getServerSnapshot();
				} else {
					getServerSnapshot = getSnapshot();
					if (null === workInProgressRoot) throw Error(formatProdErrorMessage(349));
					0 !== (workInProgressRootRenderLanes & 127) || pushStoreConsistencyCheck(fiber, getSnapshot, getServerSnapshot);
				}
				hook.memoizedState = getServerSnapshot;
				var inst = {
					value: getServerSnapshot,
					getSnapshot
				};
				hook.queue = inst;
				mountEffect(subscribeToStore.bind(null, fiber, inst, subscribe), [subscribe]);
				fiber.flags |= 2048;
				pushSimpleEffect(9, { destroy: void 0 }, updateStoreInstance.bind(null, fiber, inst, getServerSnapshot, getSnapshot), null);
				return getServerSnapshot;
			},
			useId: function() {
				var hook = mountWorkInProgressHook(), identifierPrefix = workInProgressRoot.identifierPrefix;
				if (isHydrating) {
					var JSCompiler_inline_result = treeContextOverflow;
					var idWithLeadingBit = treeContextId;
					JSCompiler_inline_result = (idWithLeadingBit & ~(1 << 32 - clz32(idWithLeadingBit) - 1)).toString(32) + JSCompiler_inline_result;
					identifierPrefix = "_" + identifierPrefix + "R_" + JSCompiler_inline_result;
					JSCompiler_inline_result = localIdCounter++;
					0 < JSCompiler_inline_result && (identifierPrefix += "H" + JSCompiler_inline_result.toString(32));
					identifierPrefix += "_";
				} else JSCompiler_inline_result = globalClientIdCounter++, identifierPrefix = "_" + identifierPrefix + "r_" + JSCompiler_inline_result.toString(32) + "_";
				return hook.memoizedState = identifierPrefix;
			},
			useHostTransitionStatus,
			useFormState: mountActionState,
			useActionState: mountActionState,
			useOptimistic: function(passthrough) {
				var hook = mountWorkInProgressHook();
				hook.memoizedState = hook.baseState = passthrough;
				var queue = {
					pending: null,
					lanes: 0,
					dispatch: null,
					lastRenderedReducer: null,
					lastRenderedState: null
				};
				hook.queue = queue;
				hook = dispatchOptimisticSetState.bind(null, currentlyRenderingFiber, !0, queue);
				queue.dispatch = hook;
				return [passthrough, hook];
			},
			useMemoCache,
			useCacheRefresh: function() {
				return mountWorkInProgressHook().memoizedState = refreshCache.bind(null, currentlyRenderingFiber);
			},
			useEffectEvent: function(callback) {
				var hook = mountWorkInProgressHook(), ref = { impl: callback };
				hook.memoizedState = ref;
				return function() {
					if (0 !== (executionContext & 2)) throw Error(formatProdErrorMessage(440));
					return ref.impl.apply(void 0, arguments);
				};
			}
		};
		var HooksDispatcherOnUpdate = {
			readContext,
			use,
			useCallback: updateCallback,
			useContext: readContext,
			useEffect: updateEffect,
			useImperativeHandle: updateImperativeHandle,
			useInsertionEffect: updateInsertionEffect,
			useLayoutEffect: updateLayoutEffect,
			useMemo: updateMemo,
			useReducer: updateReducer,
			useRef: updateRef,
			useState: function() {
				return updateReducer(basicStateReducer);
			},
			useDebugValue: mountDebugValue,
			useDeferredValue: function(value, initialValue) {
				return updateDeferredValueImpl(updateWorkInProgressHook(), currentHook.memoizedState, value, initialValue);
			},
			useTransition: function() {
				var booleanOrThenable = updateReducer(basicStateReducer)[0], start = updateWorkInProgressHook().memoizedState;
				return ["boolean" === typeof booleanOrThenable ? booleanOrThenable : useThenable(booleanOrThenable), start];
			},
			useSyncExternalStore: updateSyncExternalStore,
			useId: updateId,
			useHostTransitionStatus,
			useFormState: updateActionState,
			useActionState: updateActionState,
			useOptimistic: function(passthrough, reducer) {
				return updateOptimisticImpl(updateWorkInProgressHook(), currentHook, passthrough, reducer);
			},
			useMemoCache,
			useCacheRefresh: updateRefresh,
			useEffectEvent: updateEvent
		};
		var HooksDispatcherOnRerender = {
			readContext,
			use,
			useCallback: updateCallback,
			useContext: readContext,
			useEffect: updateEffect,
			useImperativeHandle: updateImperativeHandle,
			useInsertionEffect: updateInsertionEffect,
			useLayoutEffect: updateLayoutEffect,
			useMemo: updateMemo,
			useReducer: rerenderReducer,
			useRef: updateRef,
			useState: function() {
				return rerenderReducer(basicStateReducer);
			},
			useDebugValue: mountDebugValue,
			useDeferredValue: function(value, initialValue) {
				var hook = updateWorkInProgressHook();
				return null === currentHook ? mountDeferredValueImpl(hook, value, initialValue) : updateDeferredValueImpl(hook, currentHook.memoizedState, value, initialValue);
			},
			useTransition: function() {
				var booleanOrThenable = rerenderReducer(basicStateReducer)[0], start = updateWorkInProgressHook().memoizedState;
				return ["boolean" === typeof booleanOrThenable ? booleanOrThenable : useThenable(booleanOrThenable), start];
			},
			useSyncExternalStore: updateSyncExternalStore,
			useId: updateId,
			useHostTransitionStatus,
			useFormState: rerenderActionState,
			useActionState: rerenderActionState,
			useOptimistic: function(passthrough, reducer) {
				var hook = updateWorkInProgressHook();
				if (null !== currentHook) return updateOptimisticImpl(hook, currentHook, passthrough, reducer);
				hook.baseState = passthrough;
				return [passthrough, hook.queue.dispatch];
			},
			useMemoCache,
			useCacheRefresh: updateRefresh,
			useEffectEvent: updateEvent
		};
		function applyDerivedStateFromProps(workInProgress, ctor, getDerivedStateFromProps, nextProps) {
			ctor = workInProgress.memoizedState;
			getDerivedStateFromProps = getDerivedStateFromProps(nextProps, ctor);
			getDerivedStateFromProps = null === getDerivedStateFromProps || void 0 === getDerivedStateFromProps ? ctor : assign({}, ctor, getDerivedStateFromProps);
			workInProgress.memoizedState = getDerivedStateFromProps;
			0 === workInProgress.lanes && (workInProgress.updateQueue.baseState = getDerivedStateFromProps);
		}
		var classComponentUpdater = {
			enqueueSetState: function(inst, payload, callback) {
				inst = inst._reactInternals;
				var lane = requestUpdateLane(), update = createUpdate(lane);
				update.payload = payload;
				void 0 !== callback && null !== callback && (update.callback = callback);
				payload = enqueueUpdate(inst, update, lane);
				null !== payload && (scheduleUpdateOnFiber(payload, inst, lane), entangleTransitions(payload, inst, lane));
			},
			enqueueReplaceState: function(inst, payload, callback) {
				inst = inst._reactInternals;
				var lane = requestUpdateLane(), update = createUpdate(lane);
				update.tag = 1;
				update.payload = payload;
				void 0 !== callback && null !== callback && (update.callback = callback);
				payload = enqueueUpdate(inst, update, lane);
				null !== payload && (scheduleUpdateOnFiber(payload, inst, lane), entangleTransitions(payload, inst, lane));
			},
			enqueueForceUpdate: function(inst, callback) {
				inst = inst._reactInternals;
				var lane = requestUpdateLane(), update = createUpdate(lane);
				update.tag = 2;
				void 0 !== callback && null !== callback && (update.callback = callback);
				callback = enqueueUpdate(inst, update, lane);
				null !== callback && (scheduleUpdateOnFiber(callback, inst, lane), entangleTransitions(callback, inst, lane));
			}
		};
		function checkShouldComponentUpdate(workInProgress, ctor, oldProps, newProps, oldState, newState, nextContext) {
			workInProgress = workInProgress.stateNode;
			return "function" === typeof workInProgress.shouldComponentUpdate ? workInProgress.shouldComponentUpdate(newProps, newState, nextContext) : ctor.prototype && ctor.prototype.isPureReactComponent ? !shallowEqual(oldProps, newProps) || !shallowEqual(oldState, newState) : !0;
		}
		function callComponentWillReceiveProps(workInProgress, instance, newProps, nextContext) {
			workInProgress = instance.state;
			"function" === typeof instance.componentWillReceiveProps && instance.componentWillReceiveProps(newProps, nextContext);
			"function" === typeof instance.UNSAFE_componentWillReceiveProps && instance.UNSAFE_componentWillReceiveProps(newProps, nextContext);
			instance.state !== workInProgress && classComponentUpdater.enqueueReplaceState(instance, instance.state, null);
		}
		function resolveClassComponentProps(Component, baseProps) {
			var newProps = baseProps;
			if ("ref" in baseProps) {
				newProps = {};
				for (var propName in baseProps) "ref" !== propName && (newProps[propName] = baseProps[propName]);
			}
			if (Component = Component.defaultProps) {
				newProps === baseProps && (newProps = assign({}, newProps));
				for (var propName$77 in Component) void 0 === newProps[propName$77] && (newProps[propName$77] = Component[propName$77]);
			}
			return newProps;
		}
		function defaultOnUncaughtError(error) {
			reportGlobalError(error);
		}
		function defaultOnCaughtError(error) {
			console.error(error);
		}
		function defaultOnRecoverableError(error) {
			reportGlobalError(error);
		}
		function logUncaughtError(root, errorInfo) {
			try {
				var onUncaughtError = root.onUncaughtError;
				onUncaughtError(errorInfo.value, { componentStack: errorInfo.stack });
			} catch (e$78) {
				setTimeout(function() {
					throw e$78;
				});
			}
		}
		function logCaughtError(root, boundary, errorInfo) {
			try {
				var onCaughtError = root.onCaughtError;
				onCaughtError(errorInfo.value, {
					componentStack: errorInfo.stack,
					errorBoundary: 1 === boundary.tag ? boundary.stateNode : null
				});
			} catch (e$79) {
				setTimeout(function() {
					throw e$79;
				});
			}
		}
		function createRootErrorUpdate(root, errorInfo, lane) {
			lane = createUpdate(lane);
			lane.tag = 3;
			lane.payload = { element: null };
			lane.callback = function() {
				logUncaughtError(root, errorInfo);
			};
			return lane;
		}
		function createClassErrorUpdate(lane) {
			lane = createUpdate(lane);
			lane.tag = 3;
			return lane;
		}
		function initializeClassErrorUpdate(update, root, fiber, errorInfo) {
			var getDerivedStateFromError = fiber.type.getDerivedStateFromError;
			if ("function" === typeof getDerivedStateFromError) {
				var error = errorInfo.value;
				update.payload = function() {
					return getDerivedStateFromError(error);
				};
				update.callback = function() {
					logCaughtError(root, fiber, errorInfo);
				};
			}
			var inst = fiber.stateNode;
			null !== inst && "function" === typeof inst.componentDidCatch && (update.callback = function() {
				logCaughtError(root, fiber, errorInfo);
				"function" !== typeof getDerivedStateFromError && (null === legacyErrorBoundariesThatAlreadyFailed ? legacyErrorBoundariesThatAlreadyFailed = new Set([this]) : legacyErrorBoundariesThatAlreadyFailed.add(this));
				var stack = errorInfo.stack;
				this.componentDidCatch(errorInfo.value, { componentStack: null !== stack ? stack : "" });
			});
		}
		function throwException(root, returnFiber, sourceFiber, value, rootRenderLanes) {
			sourceFiber.flags |= 32768;
			if (null !== value && "object" === typeof value && "function" === typeof value.then) {
				returnFiber = sourceFiber.alternate;
				null !== returnFiber && propagateParentContextChanges(returnFiber, sourceFiber, rootRenderLanes, !0);
				sourceFiber = suspenseHandlerStackCursor.current;
				if (null !== sourceFiber) {
					switch (sourceFiber.tag) {
						case 31:
						case 13:
						case 19: return null === shellBoundary ? renderDidSuspendDelayIfPossible() : null === sourceFiber.alternate && 0 === workInProgressRootExitStatus && (workInProgressRootExitStatus = 3), sourceFiber.flags &= -257, sourceFiber.flags |= 65536, sourceFiber.lanes = rootRenderLanes, value === noopSuspenseyCommitThenable ? sourceFiber.flags |= 16384 : (returnFiber = sourceFiber.updateQueue, null === returnFiber ? sourceFiber.updateQueue = new Set([value]) : returnFiber.add(value), attachPingListener(root, value, rootRenderLanes)), !1;
						case 22: return sourceFiber.flags |= 65536, value === noopSuspenseyCommitThenable ? sourceFiber.flags |= 16384 : (returnFiber = sourceFiber.updateQueue, null === returnFiber ? (returnFiber = {
							transitions: null,
							markerInstances: null,
							retryQueue: new Set([value])
						}, sourceFiber.updateQueue = returnFiber) : (sourceFiber = returnFiber.retryQueue, null === sourceFiber ? returnFiber.retryQueue = new Set([value]) : sourceFiber.add(value)), attachPingListener(root, value, rootRenderLanes)), !1;
					}
					throw Error(formatProdErrorMessage(435, sourceFiber.tag));
				}
				attachPingListener(root, value, rootRenderLanes);
				renderDidSuspendDelayIfPossible();
				return !1;
			}
			if (isHydrating) return returnFiber = suspenseHandlerStackCursor.current, null !== returnFiber ? (0 === (returnFiber.flags & 65536) && (returnFiber.flags |= 256), returnFiber.flags |= 65536, returnFiber.lanes = rootRenderLanes, value !== HydrationMismatchException && (root = Error(formatProdErrorMessage(422), { cause: value }), queueHydrationError(createCapturedValueAtFiber(root, sourceFiber)))) : (value !== HydrationMismatchException && (returnFiber = Error(formatProdErrorMessage(423), { cause: value }), queueHydrationError(createCapturedValueAtFiber(returnFiber, sourceFiber))), root = root.current.alternate, root.flags |= 65536, rootRenderLanes &= -rootRenderLanes, root.lanes |= rootRenderLanes, value = createCapturedValueAtFiber(value, sourceFiber), rootRenderLanes = createRootErrorUpdate(root.stateNode, value, rootRenderLanes), enqueueCapturedUpdate(root, rootRenderLanes), 4 !== workInProgressRootExitStatus && (workInProgressRootExitStatus = 2)), !1;
			var wrapperError = Error(formatProdErrorMessage(520), { cause: value });
			wrapperError = createCapturedValueAtFiber(wrapperError, sourceFiber);
			null === workInProgressRootConcurrentErrors ? workInProgressRootConcurrentErrors = [wrapperError] : workInProgressRootConcurrentErrors.push(wrapperError);
			4 !== workInProgressRootExitStatus && (workInProgressRootExitStatus = 2);
			if (null === returnFiber) return !0;
			value = createCapturedValueAtFiber(value, sourceFiber);
			sourceFiber = returnFiber;
			do {
				switch (sourceFiber.tag) {
					case 3: return sourceFiber.flags |= 65536, root = rootRenderLanes & -rootRenderLanes, sourceFiber.lanes |= root, root = createRootErrorUpdate(sourceFiber.stateNode, value, root), enqueueCapturedUpdate(sourceFiber, root), !1;
					case 1:
						returnFiber = sourceFiber.type;
						wrapperError = sourceFiber.stateNode;
						if (0 === (sourceFiber.flags & 128) && ("function" === typeof returnFiber.getDerivedStateFromError || null !== wrapperError && "function" === typeof wrapperError.componentDidCatch && (null === legacyErrorBoundariesThatAlreadyFailed || !legacyErrorBoundariesThatAlreadyFailed.has(wrapperError)))) return sourceFiber.flags |= 65536, rootRenderLanes &= -rootRenderLanes, sourceFiber.lanes |= rootRenderLanes, rootRenderLanes = createClassErrorUpdate(rootRenderLanes), initializeClassErrorUpdate(rootRenderLanes, root, sourceFiber, value), enqueueCapturedUpdate(sourceFiber, rootRenderLanes), !1;
						break;
					case 22: if (null !== sourceFiber.memoizedState) return sourceFiber.flags |= 65536, !1;
				}
				sourceFiber = sourceFiber.return;
			} while (null !== sourceFiber);
			return !1;
		}
		var SelectiveHydrationException = Error(formatProdErrorMessage(461));
		var didReceiveUpdate = !1;
		function reconcileChildren(current, workInProgress, nextChildren, renderLanes) {
			workInProgress.child = null === current ? mountChildFibers(workInProgress, null, nextChildren, renderLanes) : reconcileChildFibers(workInProgress, current.child, nextChildren, renderLanes);
		}
		function updateForwardRef(current, workInProgress, Component, nextProps, renderLanes) {
			Component = Component.render;
			var ref = workInProgress.ref;
			if ("ref" in nextProps) {
				var propsWithoutRef = {};
				for (var key in nextProps) "ref" !== key && (propsWithoutRef[key] = nextProps[key]);
			} else propsWithoutRef = nextProps;
			prepareToReadContext(workInProgress);
			nextProps = renderWithHooks(current, workInProgress, Component, propsWithoutRef, ref, renderLanes);
			key = checkDidRenderIdHook();
			if (null !== current && !didReceiveUpdate) return bailoutHooks(current, workInProgress, renderLanes), bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
			isHydrating && key && pushMaterializedTreeId(workInProgress);
			workInProgress.flags |= 1;
			reconcileChildren(current, workInProgress, nextProps, renderLanes);
			return workInProgress.child;
		}
		function updateMemoComponent(current, workInProgress, Component, nextProps, renderLanes) {
			if (null === current) {
				var type = Component.type;
				if ("function" === typeof type && !shouldConstruct(type) && void 0 === type.defaultProps && null === Component.compare) return workInProgress.tag = 15, workInProgress.type = type, updateSimpleMemoComponent(current, workInProgress, type, nextProps, renderLanes);
				current = createFiberFromTypeAndProps(Component.type, null, nextProps, workInProgress, workInProgress.mode, renderLanes);
				current.ref = workInProgress.ref;
				current.return = workInProgress;
				return workInProgress.child = current;
			}
			type = current.child;
			if (!checkScheduledUpdateOrContext(current, renderLanes)) {
				var prevProps = type.memoizedProps;
				Component = Component.compare;
				Component = null !== Component ? Component : shallowEqual;
				if (Component(prevProps, nextProps) && current.ref === workInProgress.ref) return bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
			}
			workInProgress.flags |= 1;
			current = createWorkInProgress(type, nextProps);
			current.ref = workInProgress.ref;
			current.return = workInProgress;
			return workInProgress.child = current;
		}
		function updateSimpleMemoComponent(current, workInProgress, Component, nextProps, renderLanes) {
			if (null !== current) {
				var prevProps = current.memoizedProps;
				if (shallowEqual(prevProps, nextProps) && current.ref === workInProgress.ref) if (didReceiveUpdate = !1, workInProgress.pendingProps = nextProps = prevProps, checkScheduledUpdateOrContext(current, renderLanes)) 0 !== (current.flags & 131072) && (didReceiveUpdate = !0);
				else return workInProgress.lanes = current.lanes, bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
			}
			return updateFunctionComponent(current, workInProgress, Component, nextProps, renderLanes);
		}
		function updateOffscreenComponent(current, workInProgress, renderLanes, nextProps) {
			var nextChildren = nextProps.children, prevState = null !== current ? current.memoizedState : null;
			null === current && null === workInProgress.stateNode && (workInProgress.stateNode = {
				_visibility: 1,
				_pendingMarkers: null,
				_retryCache: null,
				_transitions: null
			});
			if ("hidden" === nextProps.mode) {
				if (0 !== (workInProgress.flags & 128)) {
					prevState = null !== prevState ? prevState.baseLanes | renderLanes : renderLanes;
					if (null !== current) {
						nextProps = workInProgress.child = current.child;
						for (nextChildren = 0; null !== nextProps;) nextChildren = nextChildren | nextProps.lanes | nextProps.childLanes, nextProps = nextProps.sibling;
						nextProps = nextChildren & ~prevState;
					} else nextProps = 0, workInProgress.child = null;
					return deferHiddenOffscreenComponent(current, workInProgress, prevState, renderLanes, nextProps);
				}
				if (0 !== (renderLanes & 536870912)) workInProgress.memoizedState = {
					baseLanes: 0,
					cachePool: null
				}, null !== current && pushTransition(workInProgress, null !== prevState ? prevState.cachePool : null), null !== prevState ? pushHiddenContext(workInProgress, prevState) : reuseHiddenContextOnStack(), pushOffscreenSuspenseHandler(workInProgress);
				else return nextProps = workInProgress.lanes = 536870912, deferHiddenOffscreenComponent(current, workInProgress, null !== prevState ? prevState.baseLanes | renderLanes : renderLanes, renderLanes, nextProps);
			} else null !== prevState ? (pushTransition(workInProgress, prevState.cachePool), pushHiddenContext(workInProgress, prevState), reuseSuspenseHandlerOnStack(), workInProgress.memoizedState = null) : (null !== current && pushTransition(workInProgress, null), reuseHiddenContextOnStack(), reuseSuspenseHandlerOnStack());
			reconcileChildren(current, workInProgress, nextChildren, renderLanes);
			return workInProgress.child;
		}
		function bailoutOffscreenComponent(current, workInProgress) {
			null !== current && 22 === current.tag || null !== workInProgress.stateNode || (workInProgress.stateNode = {
				_visibility: 1,
				_pendingMarkers: null,
				_retryCache: null,
				_transitions: null
			});
			return workInProgress.sibling;
		}
		function deferHiddenOffscreenComponent(current, workInProgress, nextBaseLanes, renderLanes, remainingChildLanes) {
			var JSCompiler_inline_result = peekCacheFromPool();
			JSCompiler_inline_result = null === JSCompiler_inline_result ? null : {
				parent: CacheContext._currentValue,
				pool: JSCompiler_inline_result
			};
			workInProgress.memoizedState = {
				baseLanes: nextBaseLanes,
				cachePool: JSCompiler_inline_result
			};
			null !== current && pushTransition(workInProgress, null);
			reuseHiddenContextOnStack();
			pushOffscreenSuspenseHandler(workInProgress);
			null !== current && propagateParentContextChanges(current, workInProgress, renderLanes, !0);
			workInProgress.childLanes = remainingChildLanes;
			return null;
		}
		function mountActivityChildren(workInProgress, nextProps) {
			nextProps = mountWorkInProgressOffscreenFiber({
				mode: nextProps.mode,
				children: nextProps.children
			}, workInProgress.mode);
			nextProps.ref = workInProgress.ref;
			workInProgress.child = nextProps;
			nextProps.return = workInProgress;
			return nextProps;
		}
		function retryActivityComponentWithoutHydrating(current, workInProgress, renderLanes) {
			reconcileChildFibers(workInProgress, current.child, null, renderLanes);
			current = mountActivityChildren(workInProgress, workInProgress.pendingProps);
			current.flags |= 2;
			popSuspenseHandler(workInProgress);
			workInProgress.memoizedState = null;
			return current;
		}
		function updateActivityComponent(current, workInProgress, renderLanes) {
			var nextProps = workInProgress.pendingProps, didSuspend = 0 !== (workInProgress.flags & 128);
			workInProgress.flags &= -129;
			if (null === current) {
				if (isHydrating) {
					if ("hidden" === nextProps.mode) return current = mountActivityChildren(workInProgress, nextProps), workInProgress.lanes = 536870912, current.memoizedState = {
						baseLanes: 0,
						cachePool: null
					}, bailoutOffscreenComponent(null, current);
					pushDehydratedActivitySuspenseHandler(workInProgress);
					(current = nextHydratableInstance) ? (current = canHydrateHydrationBoundary(current, rootOrSingletonContext), current = null !== current && "&" === current.data ? current : null, null !== current && (workInProgress.memoizedState = {
						dehydrated: current,
						treeContext: null !== treeContextProvider ? {
							id: treeContextId,
							overflow: treeContextOverflow
						} : null,
						retryLane: 536870912,
						hydrationErrors: null
					}, renderLanes = createFiberFromDehydratedFragment(current), renderLanes.return = workInProgress, workInProgress.child = renderLanes, hydrationParentFiber = workInProgress, nextHydratableInstance = null)) : current = null;
					if (null === current) throw throwOnHydrationMismatch(workInProgress);
					workInProgress.lanes = 536870912;
					return null;
				}
				return mountActivityChildren(workInProgress, nextProps);
			}
			var prevState = current.memoizedState;
			if (null !== prevState) {
				var dehydrated = prevState.dehydrated;
				pushDehydratedActivitySuspenseHandler(workInProgress);
				if (didSuspend) if (workInProgress.flags & 256) workInProgress.flags &= -257, workInProgress = retryActivityComponentWithoutHydrating(current, workInProgress, renderLanes);
				else if (null !== workInProgress.memoizedState) workInProgress.child = current.child, workInProgress.flags |= 128, workInProgress = null;
				else throw Error(formatProdErrorMessage(558));
				else if (didReceiveUpdate || propagateParentContextChanges(current, workInProgress, renderLanes, !1), didSuspend = 0 !== (renderLanes & current.childLanes), didReceiveUpdate || didSuspend) {
					if (null === currentTreeHiddenStackCursor.current) {
						nextProps = workInProgressRoot;
						if (null !== nextProps && (dehydrated = getBumpedLaneForHydration(nextProps, renderLanes), 0 !== dehydrated && dehydrated !== prevState.retryLane)) throw prevState.retryLane = dehydrated, enqueueConcurrentRenderForLane(current, dehydrated), scheduleUpdateOnFiber(nextProps, current, dehydrated), SelectiveHydrationException;
						renderDidSuspendDelayIfPossible();
					}
					workInProgress = retryActivityComponentWithoutHydrating(current, workInProgress, renderLanes);
				} else current = prevState.treeContext, nextHydratableInstance = getNextHydratable(dehydrated.nextSibling), hydrationParentFiber = workInProgress, isHydrating = !0, hydrationErrors = null, rootOrSingletonContext = !1, null !== current && restoreSuspendedTreeContext(workInProgress, current), workInProgress = mountActivityChildren(workInProgress, nextProps), workInProgress.flags |= 134221824;
				return workInProgress;
			}
			current = createWorkInProgress(current.child, {
				mode: nextProps.mode,
				children: nextProps.children
			});
			current.ref = workInProgress.ref;
			workInProgress.child = current;
			current.return = workInProgress;
			return current;
		}
		function markRef(current, workInProgress) {
			var ref = workInProgress.ref;
			if (null === ref) null !== current && null !== current.ref && (workInProgress.flags |= 4194816);
			else {
				if ("function" !== typeof ref && "object" !== typeof ref) throw Error(formatProdErrorMessage(284));
				if (null === current || current.ref !== ref) workInProgress.flags |= 4194816;
			}
		}
		function updateFunctionComponent(current, workInProgress, Component, nextProps, renderLanes) {
			prepareToReadContext(workInProgress);
			Component = renderWithHooks(current, workInProgress, Component, nextProps, void 0, renderLanes);
			nextProps = checkDidRenderIdHook();
			if (null !== current && !didReceiveUpdate) return bailoutHooks(current, workInProgress, renderLanes), bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
			isHydrating && nextProps && pushMaterializedTreeId(workInProgress);
			workInProgress.flags |= 1;
			reconcileChildren(current, workInProgress, Component, renderLanes);
			return workInProgress.child;
		}
		function replayFunctionComponent(current, workInProgress, nextProps, Component, secondArg, renderLanes) {
			prepareToReadContext(workInProgress);
			workInProgress.updateQueue = null;
			nextProps = renderWithHooksAgain(workInProgress, Component, nextProps, secondArg);
			finishRenderingHooks(current);
			Component = checkDidRenderIdHook();
			if (null !== current && !didReceiveUpdate) return bailoutHooks(current, workInProgress, renderLanes), bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
			isHydrating && Component && pushMaterializedTreeId(workInProgress);
			workInProgress.flags |= 1;
			reconcileChildren(current, workInProgress, nextProps, renderLanes);
			return workInProgress.child;
		}
		function updateClassComponent(current, workInProgress, Component, nextProps, renderLanes) {
			prepareToReadContext(workInProgress);
			if (null === workInProgress.stateNode) {
				var context = emptyContextObject, contextType = Component.contextType;
				"object" === typeof contextType && null !== contextType && (context = readContext(contextType));
				context = new Component(nextProps, context);
				workInProgress.memoizedState = null !== context.state && void 0 !== context.state ? context.state : null;
				context.updater = classComponentUpdater;
				workInProgress.stateNode = context;
				context._reactInternals = workInProgress;
				context = workInProgress.stateNode;
				context.props = nextProps;
				context.state = workInProgress.memoizedState;
				context.refs = {};
				initializeUpdateQueue(workInProgress);
				contextType = Component.contextType;
				context.context = "object" === typeof contextType && null !== contextType ? readContext(contextType) : emptyContextObject;
				context.state = workInProgress.memoizedState;
				contextType = Component.getDerivedStateFromProps;
				"function" === typeof contextType && (applyDerivedStateFromProps(workInProgress, Component, contextType, nextProps), context.state = workInProgress.memoizedState);
				"function" === typeof Component.getDerivedStateFromProps || "function" === typeof context.getSnapshotBeforeUpdate || "function" !== typeof context.UNSAFE_componentWillMount && "function" !== typeof context.componentWillMount || (contextType = context.state, "function" === typeof context.componentWillMount && context.componentWillMount(), "function" === typeof context.UNSAFE_componentWillMount && context.UNSAFE_componentWillMount(), contextType !== context.state && classComponentUpdater.enqueueReplaceState(context, context.state, null), processUpdateQueue(workInProgress, nextProps, context, renderLanes), suspendIfUpdateReadFromEntangledAsyncAction(), context.state = workInProgress.memoizedState);
				"function" === typeof context.componentDidMount && (workInProgress.flags |= 4194308);
				nextProps = !0;
			} else if (null === current) {
				context = workInProgress.stateNode;
				var unresolvedOldProps = workInProgress.memoizedProps, oldProps = resolveClassComponentProps(Component, unresolvedOldProps);
				context.props = oldProps;
				var oldContext = context.context, contextType$jscomp$0 = Component.contextType;
				contextType = emptyContextObject;
				"object" === typeof contextType$jscomp$0 && null !== contextType$jscomp$0 && (contextType = readContext(contextType$jscomp$0));
				var getDerivedStateFromProps = Component.getDerivedStateFromProps;
				contextType$jscomp$0 = "function" === typeof getDerivedStateFromProps || "function" === typeof context.getSnapshotBeforeUpdate;
				unresolvedOldProps = workInProgress.pendingProps !== unresolvedOldProps;
				contextType$jscomp$0 || "function" !== typeof context.UNSAFE_componentWillReceiveProps && "function" !== typeof context.componentWillReceiveProps || (unresolvedOldProps || oldContext !== contextType) && callComponentWillReceiveProps(workInProgress, context, nextProps, contextType);
				hasForceUpdate = !1;
				var oldState = workInProgress.memoizedState;
				context.state = oldState;
				processUpdateQueue(workInProgress, nextProps, context, renderLanes);
				suspendIfUpdateReadFromEntangledAsyncAction();
				oldContext = workInProgress.memoizedState;
				unresolvedOldProps || oldState !== oldContext || hasForceUpdate ? ("function" === typeof getDerivedStateFromProps && (applyDerivedStateFromProps(workInProgress, Component, getDerivedStateFromProps, nextProps), oldContext = workInProgress.memoizedState), (oldProps = hasForceUpdate || checkShouldComponentUpdate(workInProgress, Component, oldProps, nextProps, oldState, oldContext, contextType)) ? (contextType$jscomp$0 || "function" !== typeof context.UNSAFE_componentWillMount && "function" !== typeof context.componentWillMount || ("function" === typeof context.componentWillMount && context.componentWillMount(), "function" === typeof context.UNSAFE_componentWillMount && context.UNSAFE_componentWillMount()), "function" === typeof context.componentDidMount && (workInProgress.flags |= 4194308)) : ("function" === typeof context.componentDidMount && (workInProgress.flags |= 4194308), workInProgress.memoizedProps = nextProps, workInProgress.memoizedState = oldContext), context.props = nextProps, context.state = oldContext, context.context = contextType, nextProps = oldProps) : ("function" === typeof context.componentDidMount && (workInProgress.flags |= 4194308), nextProps = !1);
			} else {
				context = workInProgress.stateNode;
				cloneUpdateQueue(current, workInProgress);
				contextType = workInProgress.memoizedProps;
				contextType$jscomp$0 = resolveClassComponentProps(Component, contextType);
				context.props = contextType$jscomp$0;
				getDerivedStateFromProps = workInProgress.pendingProps;
				oldState = context.context;
				oldContext = Component.contextType;
				oldProps = emptyContextObject;
				"object" === typeof oldContext && null !== oldContext && (oldProps = readContext(oldContext));
				unresolvedOldProps = Component.getDerivedStateFromProps;
				(oldContext = "function" === typeof unresolvedOldProps || "function" === typeof context.getSnapshotBeforeUpdate) || "function" !== typeof context.UNSAFE_componentWillReceiveProps && "function" !== typeof context.componentWillReceiveProps || (contextType !== getDerivedStateFromProps || oldState !== oldProps) && callComponentWillReceiveProps(workInProgress, context, nextProps, oldProps);
				hasForceUpdate = !1;
				oldState = workInProgress.memoizedState;
				context.state = oldState;
				processUpdateQueue(workInProgress, nextProps, context, renderLanes);
				suspendIfUpdateReadFromEntangledAsyncAction();
				var newState = workInProgress.memoizedState;
				contextType !== getDerivedStateFromProps || oldState !== newState || hasForceUpdate || null !== current && null !== current.dependencies && checkIfContextChanged(current.dependencies) ? ("function" === typeof unresolvedOldProps && (applyDerivedStateFromProps(workInProgress, Component, unresolvedOldProps, nextProps), newState = workInProgress.memoizedState), (contextType$jscomp$0 = hasForceUpdate || checkShouldComponentUpdate(workInProgress, Component, contextType$jscomp$0, nextProps, oldState, newState, oldProps) || null !== current && null !== current.dependencies && checkIfContextChanged(current.dependencies)) ? (oldContext || "function" !== typeof context.UNSAFE_componentWillUpdate && "function" !== typeof context.componentWillUpdate || ("function" === typeof context.componentWillUpdate && context.componentWillUpdate(nextProps, newState, oldProps), "function" === typeof context.UNSAFE_componentWillUpdate && context.UNSAFE_componentWillUpdate(nextProps, newState, oldProps)), "function" === typeof context.componentDidUpdate && (workInProgress.flags |= 4), "function" === typeof context.getSnapshotBeforeUpdate && (workInProgress.flags |= 1024)) : ("function" !== typeof context.componentDidUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 4), "function" !== typeof context.getSnapshotBeforeUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 1024), workInProgress.memoizedProps = nextProps, workInProgress.memoizedState = newState), context.props = nextProps, context.state = newState, context.context = oldProps, nextProps = contextType$jscomp$0) : ("function" !== typeof context.componentDidUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 4), "function" !== typeof context.getSnapshotBeforeUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 1024), nextProps = !1);
			}
			context = nextProps;
			markRef(current, workInProgress);
			nextProps = 0 !== (workInProgress.flags & 128);
			context || nextProps ? (context = workInProgress.stateNode, Component = nextProps && "function" !== typeof Component.getDerivedStateFromError ? null : context.render(), workInProgress.flags |= 1, null !== current && nextProps ? (workInProgress.child = reconcileChildFibers(workInProgress, current.child, null, renderLanes), workInProgress.child = reconcileChildFibers(workInProgress, null, Component, renderLanes)) : reconcileChildren(current, workInProgress, Component, renderLanes), workInProgress.memoizedState = context.state, current = workInProgress.child) : current = bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
			return current;
		}
		function mountHostRootWithoutHydrating(current, workInProgress, nextChildren, renderLanes) {
			resetHydrationState();
			workInProgress.flags |= 256;
			reconcileChildren(current, workInProgress, nextChildren, renderLanes);
			return workInProgress.child;
		}
		var SUSPENDED_MARKER = {
			dehydrated: null,
			treeContext: null,
			retryLane: 0,
			hydrationErrors: null
		};
		function mountSuspenseOffscreenState(renderLanes) {
			return {
				baseLanes: renderLanes,
				cachePool: getSuspendedCache()
			};
		}
		function getRemainingWorkInPrimaryTree(current, primaryTreeDidDefer, renderLanes) {
			current = null !== current ? current.childLanes & ~renderLanes : 0;
			primaryTreeDidDefer && (current |= workInProgressDeferredLane);
			return current;
		}
		function updateSuspenseComponent(current, workInProgress, renderLanes) {
			var nextProps = workInProgress.pendingProps, showFallback = !1, didSuspend = 0 !== (workInProgress.flags & 128), JSCompiler_temp;
			(JSCompiler_temp = didSuspend) || (JSCompiler_temp = null !== current && null === current.memoizedState ? !1 : 0 !== (suspenseStackCursor.current & 2));
			JSCompiler_temp && (showFallback = !0, workInProgress.flags &= -129);
			JSCompiler_temp = 0 !== (workInProgress.flags & 32);
			workInProgress.flags &= -33;
			if (null === current) {
				if (isHydrating) {
					showFallback ? pushPrimaryTreeSuspenseHandler(workInProgress) : reuseSuspenseHandlerOnStack();
					(current = nextHydratableInstance) ? (current = canHydrateHydrationBoundary(current, rootOrSingletonContext), current = null !== current && "&" !== current.data ? current : null, null !== current && (workInProgress.memoizedState = {
						dehydrated: current,
						treeContext: null !== treeContextProvider ? {
							id: treeContextId,
							overflow: treeContextOverflow
						} : null,
						retryLane: 536870912,
						hydrationErrors: null
					}, renderLanes = createFiberFromDehydratedFragment(current), renderLanes.return = workInProgress, workInProgress.child = renderLanes, hydrationParentFiber = workInProgress, nextHydratableInstance = null)) : current = null;
					if (null === current) throw throwOnHydrationMismatch(workInProgress);
					isSuspenseInstanceFallback(current) ? workInProgress.lanes = 32 : workInProgress.lanes = 536870912;
					return null;
				}
				didSuspend = nextProps.children;
				nextProps = nextProps.fallback;
				if (showFallback) return reuseSuspenseHandlerOnStack(), showFallback = workInProgress.mode, didSuspend = mountWorkInProgressOffscreenFiber({
					mode: "hidden",
					children: didSuspend
				}, showFallback), nextProps = createFiberFromFragment(nextProps, showFallback, renderLanes, null), didSuspend.return = workInProgress, nextProps.return = workInProgress, didSuspend.sibling = nextProps, workInProgress.child = didSuspend, nextProps = workInProgress.child, nextProps.memoizedState = mountSuspenseOffscreenState(renderLanes), nextProps.childLanes = getRemainingWorkInPrimaryTree(current, JSCompiler_temp, renderLanes), workInProgress.memoizedState = SUSPENDED_MARKER, bailoutOffscreenComponent(null, nextProps);
				pushPrimaryTreeSuspenseHandler(workInProgress);
				return mountSuspensePrimaryChildren(workInProgress, didSuspend);
			}
			var prevState = current.memoizedState;
			if (null !== prevState) {
				var dehydrated$96 = prevState.dehydrated;
				if (null !== dehydrated$96) return updateDehydratedSuspenseComponent(current, workInProgress, didSuspend, JSCompiler_temp, nextProps, dehydrated$96, prevState, renderLanes);
			}
			if (showFallback) return reuseSuspenseHandlerOnStack(), showFallback = nextProps.fallback, didSuspend = workInProgress.mode, prevState = current.child, dehydrated$96 = prevState.sibling, nextProps = createWorkInProgress(prevState, {
				mode: "hidden",
				children: nextProps.children
			}), nextProps.subtreeFlags = prevState.subtreeFlags & 1206910976, null !== dehydrated$96 ? showFallback = createWorkInProgress(dehydrated$96, showFallback) : (showFallback = createFiberFromFragment(showFallback, didSuspend, renderLanes, null), showFallback.flags |= 2), showFallback.return = workInProgress, nextProps.return = workInProgress, nextProps.sibling = showFallback, workInProgress.child = nextProps, bailoutOffscreenComponent(null, nextProps), nextProps = workInProgress.child, showFallback = current.child.memoizedState, null === showFallback ? showFallback = mountSuspenseOffscreenState(renderLanes) : (didSuspend = showFallback.cachePool, null !== didSuspend ? (prevState = CacheContext._currentValue, didSuspend = didSuspend.parent !== prevState ? {
				parent: prevState,
				pool: prevState
			} : didSuspend) : didSuspend = getSuspendedCache(), showFallback = {
				baseLanes: showFallback.baseLanes | renderLanes,
				cachePool: didSuspend
			}), nextProps.memoizedState = showFallback, nextProps.childLanes = getRemainingWorkInPrimaryTree(current, JSCompiler_temp, renderLanes), workInProgress.memoizedState = SUSPENDED_MARKER, bailoutOffscreenComponent(current.child, nextProps);
			pushPrimaryTreeSuspenseHandler(workInProgress);
			renderLanes = current.child;
			current = renderLanes.sibling;
			renderLanes = createWorkInProgress(renderLanes, {
				mode: "visible",
				children: nextProps.children
			});
			renderLanes.return = workInProgress;
			renderLanes.sibling = null;
			null !== current && (JSCompiler_temp = workInProgress.deletions, null === JSCompiler_temp ? (workInProgress.deletions = [current], workInProgress.flags |= 16) : JSCompiler_temp.push(current));
			workInProgress.child = renderLanes;
			workInProgress.memoizedState = null;
			return renderLanes;
		}
		function mountSuspensePrimaryChildren(workInProgress, primaryChildren) {
			primaryChildren = mountWorkInProgressOffscreenFiber({
				mode: "visible",
				children: primaryChildren
			}, workInProgress.mode);
			primaryChildren.return = workInProgress;
			return workInProgress.child = primaryChildren;
		}
		function mountWorkInProgressOffscreenFiber(offscreenProps, mode) {
			offscreenProps = createFiberImplClass(22, offscreenProps, null, mode);
			offscreenProps.lanes = 0;
			return offscreenProps;
		}
		function retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes) {
			reconcileChildFibers(workInProgress, current.child, null, renderLanes);
			current = mountSuspensePrimaryChildren(workInProgress, workInProgress.pendingProps.children);
			current.flags |= 2;
			workInProgress.memoizedState = null;
			return current;
		}
		function updateDehydratedSuspenseComponent(current, workInProgress, didSuspend, didPrimaryChildrenDefer, nextProps, suspenseInstance, suspenseState, renderLanes) {
			if (didSuspend) {
				if (workInProgress.flags & 256) return pushPrimaryTreeSuspenseHandler(workInProgress), workInProgress.flags &= -257, retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes);
				if (null !== workInProgress.memoizedState) return reuseSuspenseHandlerOnStack(), workInProgress.child = current.child, workInProgress.flags |= 128, null;
				reuseSuspenseHandlerOnStack();
				suspenseInstance = nextProps.fallback;
				suspenseState = workInProgress.mode;
				nextProps = mountWorkInProgressOffscreenFiber({
					mode: "visible",
					children: nextProps.children
				}, suspenseState);
				suspenseInstance = createFiberFromFragment(suspenseInstance, suspenseState, renderLanes, null);
				suspenseInstance.flags |= 2;
				nextProps.return = workInProgress;
				suspenseInstance.return = workInProgress;
				nextProps.sibling = suspenseInstance;
				workInProgress.child = nextProps;
				reconcileChildFibers(workInProgress, current.child, null, renderLanes);
				nextProps = workInProgress.child;
				nextProps.memoizedState = mountSuspenseOffscreenState(renderLanes);
				nextProps.childLanes = getRemainingWorkInPrimaryTree(current, didPrimaryChildrenDefer, renderLanes);
				workInProgress.memoizedState = SUSPENDED_MARKER;
				return bailoutOffscreenComponent(null, nextProps);
			}
			pushPrimaryTreeSuspenseHandler(workInProgress);
			if (isSuspenseInstanceFallback(suspenseInstance)) {
				didPrimaryChildrenDefer = suspenseInstance.nextSibling && suspenseInstance.nextSibling.dataset;
				if (didPrimaryChildrenDefer) var digest = didPrimaryChildrenDefer.dgst;
				didPrimaryChildrenDefer = digest;
				"" !== didPrimaryChildrenDefer && (nextProps = Error(formatProdErrorMessage(419)), nextProps.stack = "", nextProps.digest = didPrimaryChildrenDefer, queueHydrationError({
					value: nextProps,
					source: null,
					stack: null
				}));
				return retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes);
			}
			didReceiveUpdate || propagateParentContextChanges(current, workInProgress, renderLanes, !1);
			didPrimaryChildrenDefer = 0 !== (renderLanes & current.childLanes);
			if (didReceiveUpdate || didPrimaryChildrenDefer) {
				if (null !== currentTreeHiddenStackCursor.current) return retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes);
				didPrimaryChildrenDefer = workInProgressRoot;
				if (null !== didPrimaryChildrenDefer && (nextProps = getBumpedLaneForHydration(didPrimaryChildrenDefer, renderLanes), 0 !== nextProps && nextProps !== suspenseState.retryLane)) throw suspenseState.retryLane = nextProps, enqueueConcurrentRenderForLane(current, nextProps), scheduleUpdateOnFiber(didPrimaryChildrenDefer, current, nextProps), SelectiveHydrationException;
				isSuspenseInstancePending(suspenseInstance) || renderDidSuspendDelayIfPossible();
				return retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes);
			}
			if (isSuspenseInstancePending(suspenseInstance)) return workInProgress.flags |= 192, workInProgress.child = current.child, null;
			current = suspenseState.treeContext;
			nextHydratableInstance = getNextHydratable(suspenseInstance.nextSibling);
			hydrationParentFiber = workInProgress;
			isHydrating = !0;
			hydrationErrors = null;
			rootOrSingletonContext = !1;
			null !== current && restoreSuspendedTreeContext(workInProgress, current);
			workInProgress = mountSuspensePrimaryChildren(workInProgress, nextProps.children);
			workInProgress.flags |= 134221824;
			return workInProgress;
		}
		function scheduleSuspenseWorkOnFiber(fiber, renderLanes, propagationRoot) {
			fiber.lanes |= renderLanes;
			var alternate = fiber.alternate;
			null !== alternate && (alternate.lanes |= renderLanes);
			scheduleContextWorkOnParentPath(fiber.return, renderLanes, propagationRoot);
		}
		function findLastContentRow(firstChild) {
			for (var lastContentRow = null; null !== firstChild;) {
				var currentRow = firstChild.alternate;
				null !== currentRow && null === findFirstSuspended(currentRow) && (lastContentRow = firstChild);
				firstChild = firstChild.sibling;
			}
			return lastContentRow;
		}
		function initSuspenseListRenderState(workInProgress, isBackwards, tail, lastContentRow, tailMode, treeForkCount) {
			var renderState = workInProgress.memoizedState;
			null === renderState ? workInProgress.memoizedState = {
				isBackwards,
				rendering: null,
				renderingStartTime: 0,
				last: lastContentRow,
				tail,
				tailMode,
				treeForkCount
			} : (renderState.isBackwards = isBackwards, renderState.rendering = null, renderState.renderingStartTime = 0, renderState.last = lastContentRow, renderState.tail = tail, renderState.tailMode = tailMode, renderState.treeForkCount = treeForkCount);
		}
		function reverseChildren(fiber) {
			var row = fiber.child;
			for (fiber.child = null; null !== row;) {
				var nextRow = row.sibling;
				row.sibling = fiber.child;
				fiber.child = row;
				row = nextRow;
			}
		}
		function updateSuspenseListComponent(current, workInProgress, renderLanes) {
			var nextProps = workInProgress.pendingProps, revealOrder = nextProps.revealOrder, tailMode = nextProps.tail;
			nextProps = nextProps.children;
			var suspenseContext = suspenseStackCursor.current;
			if (workInProgress.flags & 128) return pushSuspenseListContext(workInProgress, suspenseContext), null;
			var shouldForceFallback = 0 !== (suspenseContext & 2);
			shouldForceFallback ? (suspenseContext = suspenseContext & 1 | 2, workInProgress.flags |= 128) : suspenseContext &= 1;
			pushSuspenseListContext(workInProgress, suspenseContext);
			"backwards" === revealOrder && null !== current ? (reverseChildren(current), reconcileChildren(current, workInProgress, nextProps, renderLanes), reverseChildren(current)) : reconcileChildren(current, workInProgress, nextProps, renderLanes);
			nextProps = isHydrating ? treeForkCount : 0;
			if (!shouldForceFallback && null !== current && 0 !== (current.flags & 128)) a: for (current = workInProgress.child; null !== current;) {
				if (13 === current.tag) null !== current.memoizedState && scheduleSuspenseWorkOnFiber(current, renderLanes, workInProgress);
				else if (19 === current.tag) scheduleSuspenseWorkOnFiber(current, renderLanes, workInProgress);
				else if (null !== current.child) {
					current.child.return = current;
					current = current.child;
					continue;
				}
				if (current === workInProgress) break a;
				for (; null === current.sibling;) {
					if (null === current.return || current.return === workInProgress) break a;
					current = current.return;
				}
				current.sibling.return = current.return;
				current = current.sibling;
			}
			switch (revealOrder) {
				case "backwards":
					renderLanes = findLastContentRow(workInProgress.child);
					null === renderLanes ? (revealOrder = workInProgress.child, workInProgress.child = null) : (revealOrder = renderLanes.sibling, renderLanes.sibling = null, reverseChildren(workInProgress));
					initSuspenseListRenderState(workInProgress, !0, revealOrder, null, tailMode, nextProps);
					break;
				case "unstable_legacy-backwards":
					renderLanes = null;
					revealOrder = workInProgress.child;
					for (workInProgress.child = null; null !== revealOrder;) {
						current = revealOrder.alternate;
						if (null !== current && null === findFirstSuspended(current)) {
							workInProgress.child = revealOrder;
							break;
						}
						current = revealOrder.sibling;
						revealOrder.sibling = renderLanes;
						renderLanes = revealOrder;
						revealOrder = current;
					}
					initSuspenseListRenderState(workInProgress, !0, renderLanes, null, tailMode, nextProps);
					break;
				case "together":
					initSuspenseListRenderState(workInProgress, !1, null, null, void 0, nextProps);
					break;
				case "independent":
					workInProgress.memoizedState = null;
					break;
				default: renderLanes = findLastContentRow(workInProgress.child), null === renderLanes ? (revealOrder = workInProgress.child, workInProgress.child = null) : (revealOrder = renderLanes.sibling, renderLanes.sibling = null), initSuspenseListRenderState(workInProgress, !1, revealOrder, renderLanes, tailMode, nextProps);
			}
			return workInProgress.child;
		}
		function updateContextProvider(current, workInProgress, renderLanes) {
			var newProps = workInProgress.pendingProps;
			pushProvider(workInProgress, workInProgress.type, newProps.value);
			reconcileChildren(current, workInProgress, newProps.children, renderLanes);
			return workInProgress.child;
		}
		function bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes) {
			null !== current && (workInProgress.dependencies = current.dependencies);
			workInProgressRootSkippedLanes |= workInProgress.lanes;
			if (0 === (renderLanes & workInProgress.childLanes)) if (null !== current) {
				if (propagateParentContextChanges(current, workInProgress, renderLanes, !1), 0 === (renderLanes & workInProgress.childLanes)) return null;
			} else return null;
			if (null !== current && workInProgress.child !== current.child) throw Error(formatProdErrorMessage(153));
			if (null !== workInProgress.child) {
				current = workInProgress.child;
				renderLanes = createWorkInProgress(current, current.pendingProps);
				workInProgress.child = renderLanes;
				for (renderLanes.return = workInProgress; null !== current.sibling;) current = current.sibling, renderLanes = renderLanes.sibling = createWorkInProgress(current, current.pendingProps), renderLanes.return = workInProgress;
				renderLanes.sibling = null;
			}
			return workInProgress.child;
		}
		function checkScheduledUpdateOrContext(current, renderLanes) {
			if (0 !== (current.lanes & renderLanes)) return !0;
			current = current.dependencies;
			return null !== current && checkIfContextChanged(current) ? !0 : !1;
		}
		function attemptEarlyBailoutIfNoScheduledUpdate(current, workInProgress, renderLanes) {
			switch (workInProgress.tag) {
				case 3:
					pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo);
					pushProvider(workInProgress, CacheContext, current.memoizedState.cache);
					resetHydrationState();
					break;
				case 27:
				case 5:
					pushHostContext(workInProgress);
					break;
				case 4:
					pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo);
					break;
				case 10:
					pushProvider(workInProgress, workInProgress.type, workInProgress.memoizedProps.value);
					break;
				case 31:
					if (null !== workInProgress.memoizedState) return workInProgress.flags |= 128, pushDehydratedActivitySuspenseHandler(workInProgress), null;
					break;
				case 13:
					var state$108 = workInProgress.memoizedState;
					if (null !== state$108) {
						if (null !== state$108.dehydrated) return pushPrimaryTreeSuspenseHandler(workInProgress), workInProgress.flags |= 128, null;
						state$108 = propagateParentContextChanges(current, workInProgress, renderLanes, !1);
						var primaryChildLanes = workInProgress.child.childLanes;
						if (state$108 || 0 !== (renderLanes & primaryChildLanes)) return updateSuspenseComponent(current, workInProgress, renderLanes);
						pushPrimaryTreeSuspenseHandler(workInProgress);
						current = bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
						return null !== current ? current.sibling : null;
					}
					pushPrimaryTreeSuspenseHandler(workInProgress);
					break;
				case 19:
					if (workInProgress.flags & 128) return updateSuspenseListComponent(current, workInProgress, renderLanes);
					primaryChildLanes = 0 !== (current.flags & 128);
					state$108 = 0 !== (renderLanes & workInProgress.childLanes);
					state$108 || (propagateParentContextChanges(current, workInProgress, renderLanes, !1), state$108 = 0 !== (renderLanes & workInProgress.childLanes));
					if (primaryChildLanes) {
						if (state$108) return updateSuspenseListComponent(current, workInProgress, renderLanes);
						workInProgress.flags |= 128;
					}
					primaryChildLanes = workInProgress.memoizedState;
					null !== primaryChildLanes && (primaryChildLanes.rendering = null, primaryChildLanes.tail = null, primaryChildLanes.lastEffect = null);
					pushSuspenseListContext(workInProgress, suspenseStackCursor.current);
					if (state$108) break;
					else return null;
				case 22: return workInProgress.lanes = 0, updateOffscreenComponent(current, workInProgress, renderLanes, workInProgress.pendingProps);
				case 24: pushProvider(workInProgress, CacheContext, current.memoizedState.cache);
			}
			return bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
		}
		function beginWork(current, workInProgress, renderLanes) {
			if (null !== current) if (current.memoizedProps !== workInProgress.pendingProps) didReceiveUpdate = !0;
			else {
				if (!checkScheduledUpdateOrContext(current, renderLanes) && 0 === (workInProgress.flags & 128)) return didReceiveUpdate = !1, attemptEarlyBailoutIfNoScheduledUpdate(current, workInProgress, renderLanes);
				didReceiveUpdate = 0 !== (current.flags & 131072) ? !0 : !1;
			}
			else didReceiveUpdate = !1, isHydrating && 0 !== (workInProgress.flags & 1048576) && pushTreeId(workInProgress, treeForkCount, workInProgress.index);
			workInProgress.lanes = 0;
			switch (workInProgress.tag) {
				case 16:
					a: {
						var props = workInProgress.pendingProps;
						current = resolveLazy(workInProgress.elementType);
						workInProgress.type = current;
						if ("function" === typeof current) shouldConstruct(current) ? (props = resolveClassComponentProps(current, props), workInProgress.tag = 1, workInProgress = updateClassComponent(null, workInProgress, current, props, renderLanes)) : (workInProgress.tag = 0, workInProgress = updateFunctionComponent(null, workInProgress, current, props, renderLanes));
						else {
							if (void 0 !== current && null !== current) {
								var $$typeof = current.$$typeof;
								if ($$typeof === REACT_FORWARD_REF_TYPE) {
									workInProgress.tag = 11;
									workInProgress = updateForwardRef(null, workInProgress, current, props, renderLanes);
									break a;
								} else if ($$typeof === REACT_MEMO_TYPE) {
									workInProgress.tag = 14;
									workInProgress = updateMemoComponent(null, workInProgress, current, props, renderLanes);
									break a;
								} else if ($$typeof === REACT_CONTEXT_TYPE) {
									workInProgress.tag = 10;
									workInProgress.type = current;
									workInProgress = updateContextProvider(null, workInProgress, renderLanes);
									break a;
								}
							}
							workInProgress = getComponentNameFromType(current) || current;
							throw Error(formatProdErrorMessage(306, workInProgress, ""));
						}
					}
					return workInProgress;
				case 0: return updateFunctionComponent(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
				case 1: return props = workInProgress.type, $$typeof = resolveClassComponentProps(props, workInProgress.pendingProps), updateClassComponent(current, workInProgress, props, $$typeof, renderLanes);
				case 3:
					a: {
						pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo);
						if (null === current) throw Error(formatProdErrorMessage(387));
						props = workInProgress.pendingProps;
						var prevState = workInProgress.memoizedState;
						$$typeof = prevState.element;
						cloneUpdateQueue(current, workInProgress);
						processUpdateQueue(workInProgress, props, null, renderLanes);
						var nextState = workInProgress.memoizedState;
						props = nextState.cache;
						pushProvider(workInProgress, CacheContext, props);
						props !== prevState.cache && propagateContextChanges(workInProgress, [CacheContext], renderLanes, !0);
						suspendIfUpdateReadFromEntangledAsyncAction();
						props = nextState.element;
						if (prevState.isDehydrated) if (prevState = {
							element: props,
							isDehydrated: !1,
							cache: nextState.cache
						}, workInProgress.updateQueue.baseState = prevState, workInProgress.memoizedState = prevState, workInProgress.flags & 256) {
							workInProgress = mountHostRootWithoutHydrating(current, workInProgress, props, renderLanes);
							break a;
						} else if (props !== $$typeof) {
							$$typeof = createCapturedValueAtFiber(Error(formatProdErrorMessage(424)), workInProgress);
							queueHydrationError($$typeof);
							workInProgress = mountHostRootWithoutHydrating(current, workInProgress, props, renderLanes);
							break a;
						} else {
							current = workInProgress.stateNode.containerInfo;
							switch (current.nodeType) {
								case 9:
									current = current.body;
									break;
								default: current = "HTML" === current.nodeName ? current.ownerDocument.body : current;
							}
							nextHydratableInstance = getNextHydratable(current.firstChild);
							hydrationParentFiber = workInProgress;
							isHydrating = !0;
							hydrationErrors = null;
							rootOrSingletonContext = !0;
							renderLanes = mountChildFibers(workInProgress, null, props, renderLanes);
							for (workInProgress.child = renderLanes; renderLanes;) renderLanes.flags = renderLanes.flags & -3 | 134221824, renderLanes = renderLanes.sibling;
						}
						else {
							resetHydrationState();
							if (props === $$typeof) {
								workInProgress = bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
								break a;
							}
							reconcileChildren(current, workInProgress, props, renderLanes);
						}
						workInProgress = workInProgress.child;
					}
					return workInProgress;
				case 26: return markRef(current, workInProgress), null === current ? (renderLanes = getResource(workInProgress.type, null, workInProgress.pendingProps, null)) ? workInProgress.memoizedState = renderLanes : isHydrating || (workInProgress.stateNode = createHoistableInstance(workInProgress.type, workInProgress.pendingProps, rootInstanceStackCursor.current, workInProgress)) : workInProgress.memoizedState = getResource(workInProgress.type, current.memoizedProps, workInProgress.pendingProps, current.memoizedState), null;
				case 27: return pushHostContext(workInProgress), null === current && isHydrating && (props = workInProgress.stateNode = resolveSingletonInstance(workInProgress.type, workInProgress.pendingProps, rootInstanceStackCursor.current), hydrationParentFiber = workInProgress, rootOrSingletonContext = !0, $$typeof = nextHydratableInstance, isSingletonScope(workInProgress.type) ? (previousHydratableOnEnteringScopedSingleton = $$typeof, nextHydratableInstance = getNextHydratable(props.firstChild)) : nextHydratableInstance = $$typeof), reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), markRef(current, workInProgress), null === current && (workInProgress.flags |= 4194304), workInProgress.child;
				case 5:
					if (null === current && isHydrating) {
						if ($$typeof = props = nextHydratableInstance) props = canHydrateInstance(props, workInProgress.type, workInProgress.pendingProps, rootOrSingletonContext), null !== props ? (workInProgress.stateNode = props, hydrationParentFiber = workInProgress, nextHydratableInstance = getNextHydratable(props.firstChild), rootOrSingletonContext = !1, $$typeof = !0) : $$typeof = !1;
						$$typeof || throwOnHydrationMismatch(workInProgress);
					}
					pushHostContext(workInProgress);
					$$typeof = workInProgress.type;
					prevState = workInProgress.pendingProps;
					nextState = null !== current ? current.memoizedProps : null;
					props = prevState.children;
					shouldSetTextContent($$typeof, prevState) ? props = null : null !== nextState && shouldSetTextContent($$typeof, nextState) && (workInProgress.flags |= 32);
					null !== workInProgress.memoizedState && ($$typeof = renderWithHooks(current, workInProgress, TransitionAwareHostComponent, null, null, renderLanes), HostTransitionContext._currentValue = $$typeof);
					markRef(current, workInProgress);
					reconcileChildren(current, workInProgress, props, renderLanes);
					return workInProgress.child;
				case 6:
					if (null === current && isHydrating) {
						if (current = renderLanes = nextHydratableInstance) renderLanes = canHydrateTextInstance(renderLanes, workInProgress.pendingProps, rootOrSingletonContext), null !== renderLanes ? (workInProgress.stateNode = renderLanes, hydrationParentFiber = workInProgress, nextHydratableInstance = null, current = !0) : current = !1;
						current || throwOnHydrationMismatch(workInProgress);
					}
					return null;
				case 13: return updateSuspenseComponent(current, workInProgress, renderLanes);
				case 4: return pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo), props = workInProgress.pendingProps, null === current ? workInProgress.child = reconcileChildFibers(workInProgress, null, props, renderLanes) : reconcileChildren(current, workInProgress, props, renderLanes), workInProgress.child;
				case 11: return updateForwardRef(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
				case 7: return props = workInProgress.pendingProps, markRef(current, workInProgress), reconcileChildren(current, workInProgress, props, renderLanes), workInProgress.child;
				case 8: return reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), workInProgress.child;
				case 12: return reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), workInProgress.child;
				case 10: return updateContextProvider(current, workInProgress, renderLanes);
				case 9: return $$typeof = workInProgress.type._context, props = workInProgress.pendingProps.children, prepareToReadContext(workInProgress), $$typeof = readContext($$typeof), props = props($$typeof), workInProgress.flags |= 1, reconcileChildren(current, workInProgress, props, renderLanes), workInProgress.child;
				case 14: return updateMemoComponent(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
				case 15: return updateSimpleMemoComponent(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
				case 19: return updateSuspenseListComponent(current, workInProgress, renderLanes);
				case 31: return updateActivityComponent(current, workInProgress, renderLanes);
				case 22: return updateOffscreenComponent(current, workInProgress, renderLanes, workInProgress.pendingProps);
				case 24: return prepareToReadContext(workInProgress), props = readContext(CacheContext), null === current ? ($$typeof = peekCacheFromPool(), null === $$typeof && ($$typeof = workInProgressRoot, prevState = createCache(), $$typeof.pooledCache = prevState, prevState.refCount++, null !== prevState && ($$typeof.pooledCacheLanes |= renderLanes), $$typeof = prevState), workInProgress.memoizedState = {
					parent: props,
					cache: $$typeof
				}, initializeUpdateQueue(workInProgress), pushProvider(workInProgress, CacheContext, $$typeof)) : (0 !== (current.lanes & renderLanes) && (cloneUpdateQueue(current, workInProgress), processUpdateQueue(workInProgress, null, null, renderLanes), suspendIfUpdateReadFromEntangledAsyncAction()), $$typeof = current.memoizedState, prevState = workInProgress.memoizedState, $$typeof.parent !== props ? ($$typeof = {
					parent: props,
					cache: props
				}, workInProgress.memoizedState = $$typeof, 0 === workInProgress.lanes && (workInProgress.memoizedState = workInProgress.updateQueue.baseState = $$typeof), pushProvider(workInProgress, CacheContext, props)) : (props = prevState.cache, pushProvider(workInProgress, CacheContext, props), props !== $$typeof.cache && propagateContextChanges(workInProgress, [CacheContext], renderLanes, !0))), reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), workInProgress.child;
				case 30: return null === workInProgress.stateNode && (workInProgress.stateNode = {
					autoName: null,
					paired: null,
					clones: null,
					ref: null
				}), props = workInProgress.pendingProps, null != props.name && "auto" !== props.name ? workInProgress.flags |= null === current ? 18882560 : 18874368 : isHydrating && pushMaterializedTreeId(workInProgress), null !== current && current.memoizedProps.name !== props.name ? workInProgress.flags |= 4194816 : markRef(current, workInProgress), reconcileChildren(current, workInProgress, props.children, renderLanes), workInProgress.child;
				case 29: throw workInProgress.pendingProps;
			}
			throw Error(formatProdErrorMessage(156, workInProgress.tag));
		}
		function markUpdate(workInProgress) {
			workInProgress.flags |= 4;
		}
		function preloadInstanceAndSuspendIfNeeded(workInProgress, type, oldProps, newProps, renderLanes) {
			var JSCompiler_temp;
			if (JSCompiler_temp = 0 !== (workInProgress.mode & 32)) JSCompiler_temp = null === oldProps ? maySuspendCommit(type, newProps) : maySuspendCommit(type, newProps) && (newProps.src !== oldProps.src || newProps.srcSet !== oldProps.srcSet);
			if (JSCompiler_temp) {
				if (workInProgress.flags |= 16777216, (renderLanes & 335544128) === renderLanes) if (workInProgress.stateNode.complete) workInProgress.flags |= 8192;
				else if (shouldRemainOnPreviousScreen()) workInProgress.flags |= 8192;
				else throw suspendedThenable = noopSuspenseyCommitThenable, SuspenseyCommitException;
			} else workInProgress.flags &= -16777217;
		}
		function preloadResourceAndSuspendIfNeeded(workInProgress, resource) {
			if ("stylesheet" !== resource.type || 0 !== (resource.state.loading & 4)) workInProgress.flags &= -16777217;
			else if (workInProgress.flags |= 16777216, !preloadResource(resource)) if (shouldRemainOnPreviousScreen()) workInProgress.flags |= 8192;
			else throw suspendedThenable = noopSuspenseyCommitThenable, SuspenseyCommitException;
		}
		function scheduleRetryEffect(workInProgress, retryQueue) {
			null !== retryQueue && (workInProgress.flags |= 4);
			workInProgress.flags & 16384 && (retryQueue = 22 !== workInProgress.tag ? claimNextRetryLane() : 536870912, workInProgress.lanes |= retryQueue, workInProgressSuspendedRetryLanes |= retryQueue);
		}
		function cutOffTailIfNeeded(renderState, hasRenderedATailFallback) {
			if (!isHydrating) switch (renderState.tailMode) {
				case "visible": break;
				case "collapsed":
					for (var tailNode = renderState.tail, lastTailNode = null; null !== tailNode;) null !== tailNode.alternate && (lastTailNode = tailNode), tailNode = tailNode.sibling;
					null === lastTailNode ? hasRenderedATailFallback || null === renderState.tail ? renderState.tail = null : renderState.tail.sibling = null : lastTailNode.sibling = null;
					break;
				default:
					hasRenderedATailFallback = renderState.tail;
					for (tailNode = null; null !== hasRenderedATailFallback;) null !== hasRenderedATailFallback.alternate && (tailNode = hasRenderedATailFallback), hasRenderedATailFallback = hasRenderedATailFallback.sibling;
					null === tailNode ? renderState.tail = null : tailNode.sibling = null;
			}
		}
		function bubbleProperties(completedWork) {
			var didBailout = null !== completedWork.alternate && completedWork.alternate.child === completedWork.child, newChildLanes = 0, subtreeFlags = 0;
			if (didBailout) for (var child$113 = completedWork.child; null !== child$113;) newChildLanes |= child$113.lanes | child$113.childLanes, subtreeFlags |= child$113.subtreeFlags & 1206910976, subtreeFlags |= child$113.flags & 1206910976, child$113.return = completedWork, child$113 = child$113.sibling;
			else for (child$113 = completedWork.child; null !== child$113;) newChildLanes |= child$113.lanes | child$113.childLanes, subtreeFlags |= child$113.subtreeFlags, subtreeFlags |= child$113.flags, child$113.return = completedWork, child$113 = child$113.sibling;
			completedWork.subtreeFlags |= subtreeFlags;
			completedWork.childLanes = newChildLanes;
			return didBailout;
		}
		function completeWork(current, workInProgress, renderLanes) {
			var newProps = workInProgress.pendingProps;
			popTreeContext(workInProgress);
			switch (workInProgress.tag) {
				case 16:
				case 15:
				case 0:
				case 11:
				case 7:
				case 8:
				case 12:
				case 9:
				case 14: return bubbleProperties(workInProgress), null;
				case 1: return bubbleProperties(workInProgress), null;
				case 3:
					renderLanes = workInProgress.stateNode;
					newProps = null;
					null !== current && (newProps = current.memoizedState.cache);
					workInProgress.memoizedState.cache !== newProps && (workInProgress.flags |= 2048);
					popProvider(CacheContext);
					popHostContainer();
					renderLanes.pendingContext && (renderLanes.context = renderLanes.pendingContext, renderLanes.pendingContext = null);
					if (null === current || null === current.child) popHydrationState(workInProgress) ? markUpdate(workInProgress) : null === current || current.memoizedState.isDehydrated && 0 === (workInProgress.flags & 256) || (workInProgress.flags |= 1024, upgradeHydrationErrorsToRecoverable());
					bubbleProperties(workInProgress);
					return null;
				case 26:
					var type = workInProgress.type, nextResource = workInProgress.memoizedState;
					null === current ? (markUpdate(workInProgress), null !== nextResource ? (bubbleProperties(workInProgress), preloadResourceAndSuspendIfNeeded(workInProgress, nextResource)) : (bubbleProperties(workInProgress), preloadInstanceAndSuspendIfNeeded(workInProgress, type, null, newProps, renderLanes))) : nextResource ? nextResource !== current.memoizedState ? (markUpdate(workInProgress), bubbleProperties(workInProgress), preloadResourceAndSuspendIfNeeded(workInProgress, nextResource)) : (bubbleProperties(workInProgress), workInProgress.flags &= -16777217) : (current = current.memoizedProps, current !== newProps && markUpdate(workInProgress), bubbleProperties(workInProgress), preloadInstanceAndSuspendIfNeeded(workInProgress, type, current, newProps, renderLanes));
					return null;
				case 27:
					popHostContext(workInProgress);
					renderLanes = rootInstanceStackCursor.current;
					type = workInProgress.type;
					if (null !== current && null != workInProgress.stateNode) current.memoizedProps !== newProps && markUpdate(workInProgress);
					else {
						if (!newProps) {
							if (null === workInProgress.stateNode) throw Error(formatProdErrorMessage(166));
							bubbleProperties(workInProgress);
							workInProgress.subtreeFlags &= -33554433;
							return null;
						}
						current = contextStackCursor.current;
						popHydrationState(workInProgress) ? prepareToHydrateHostInstance(workInProgress, current) : (current = resolveSingletonInstance(type, newProps, renderLanes), workInProgress.stateNode = current, markUpdate(workInProgress));
					}
					bubbleProperties(workInProgress);
					workInProgress.subtreeFlags &= -33554433;
					return null;
				case 5:
					popHostContext(workInProgress);
					type = workInProgress.type;
					if (null !== current && null != workInProgress.stateNode) current.memoizedProps !== newProps && markUpdate(workInProgress);
					else {
						if (!newProps) {
							if (null === workInProgress.stateNode) throw Error(formatProdErrorMessage(166));
							bubbleProperties(workInProgress);
							workInProgress.subtreeFlags &= -33554433;
							return null;
						}
						nextResource = contextStackCursor.current;
						if (popHydrationState(workInProgress)) prepareToHydrateHostInstance(workInProgress, nextResource);
						else {
							var ownerDocument = getOwnerDocumentFromRootContainer(rootInstanceStackCursor.current);
							switch (nextResource) {
								case 1:
									nextResource = ownerDocument.createElementNS("http://www.w3.org/2000/svg", type);
									break;
								case 2:
									nextResource = ownerDocument.createElementNS("http://www.w3.org/1998/Math/MathML", type);
									break;
								default: switch (type) {
									case "svg":
										nextResource = ownerDocument.createElementNS("http://www.w3.org/2000/svg", type);
										break;
									case "math":
										nextResource = ownerDocument.createElementNS("http://www.w3.org/1998/Math/MathML", type);
										break;
									case "script":
										nextResource = ownerDocument.createElement("div");
										nextResource.innerHTML = "<script><\/script>";
										nextResource = nextResource.removeChild(nextResource.firstChild);
										break;
									case "select":
										nextResource = "string" === typeof newProps.is ? ownerDocument.createElement("select", { is: newProps.is }) : ownerDocument.createElement("select");
										newProps.multiple ? nextResource.multiple = !0 : newProps.size && (nextResource.size = newProps.size);
										break;
									default: nextResource = "string" === typeof newProps.is ? ownerDocument.createElement(type, { is: newProps.is }) : ownerDocument.createElement(type);
								}
							}
							nextResource[internalInstanceKey] = workInProgress;
							nextResource[internalPropsKey] = newProps;
							a: for (ownerDocument = workInProgress.child; null !== ownerDocument;) {
								if (5 === ownerDocument.tag || 6 === ownerDocument.tag) nextResource.appendChild(ownerDocument.stateNode);
								else if (4 !== ownerDocument.tag && 27 !== ownerDocument.tag && null !== ownerDocument.child) {
									ownerDocument.child.return = ownerDocument;
									ownerDocument = ownerDocument.child;
									continue;
								}
								if (ownerDocument === workInProgress) break a;
								for (; null === ownerDocument.sibling;) {
									if (null === ownerDocument.return || ownerDocument.return === workInProgress) break a;
									ownerDocument = ownerDocument.return;
								}
								ownerDocument.sibling.return = ownerDocument.return;
								ownerDocument = ownerDocument.sibling;
							}
							workInProgress.stateNode = nextResource;
							a: switch (setInitialProperties(nextResource, type, newProps), type) {
								case "button":
								case "input":
								case "select":
								case "textarea":
									newProps = !!newProps.autoFocus;
									break a;
								case "img":
									newProps = !0;
									break a;
								default: newProps = !1;
							}
							newProps && markUpdate(workInProgress);
						}
					}
					bubbleProperties(workInProgress);
					workInProgress.subtreeFlags &= -33554433;
					preloadInstanceAndSuspendIfNeeded(workInProgress, workInProgress.type, null === current ? null : current.memoizedProps, workInProgress.pendingProps, renderLanes);
					return null;
				case 6:
					if (current && null != workInProgress.stateNode) current.memoizedProps !== newProps && markUpdate(workInProgress);
					else {
						if ("string" !== typeof newProps && null === workInProgress.stateNode) throw Error(formatProdErrorMessage(166));
						current = rootInstanceStackCursor.current;
						if (popHydrationState(workInProgress)) {
							current = workInProgress.stateNode;
							renderLanes = workInProgress.memoizedProps;
							newProps = null;
							type = hydrationParentFiber;
							if (null !== type) switch (type.tag) {
								case 27:
								case 5: newProps = type.memoizedProps;
							}
							current[internalInstanceKey] = workInProgress;
							current = current.nodeValue === renderLanes || null !== newProps && !0 === newProps.suppressHydrationWarning || checkForUnmatchedText(current.nodeValue, renderLanes) ? !0 : !1;
							current || throwOnHydrationMismatch(workInProgress, !0);
						} else current = getOwnerDocumentFromRootContainer(current).createTextNode(newProps), current[internalInstanceKey] = workInProgress, workInProgress.stateNode = current;
					}
					bubbleProperties(workInProgress);
					return null;
				case 31:
					renderLanes = workInProgress.memoizedState;
					if (null === current || null !== current.memoizedState) {
						newProps = popHydrationState(workInProgress);
						if (null !== renderLanes) {
							if (null === current) {
								if (!newProps) throw Error(formatProdErrorMessage(318));
								current = workInProgress.memoizedState;
								current = null !== current ? current.dehydrated : null;
								if (!current) throw Error(formatProdErrorMessage(557));
								current[internalInstanceKey] = workInProgress;
							} else resetHydrationState(), 0 === (workInProgress.flags & 128) && (workInProgress.memoizedState = null), workInProgress.flags |= 4;
							bubbleProperties(workInProgress);
							current = !1;
						} else renderLanes = upgradeHydrationErrorsToRecoverable(), null !== current && null !== current.memoizedState && (current.memoizedState.hydrationErrors = renderLanes), current = !0;
						if (!current) {
							if (workInProgress.flags & 256) return popSuspenseHandler(workInProgress), workInProgress;
							popSuspenseHandler(workInProgress);
							return null;
						}
						if (0 !== (workInProgress.flags & 128)) throw Error(formatProdErrorMessage(558));
					}
					bubbleProperties(workInProgress);
					return null;
				case 13:
					newProps = workInProgress.memoizedState;
					if (null === current || null !== current.memoizedState && null !== current.memoizedState.dehydrated) {
						type = popHydrationState(workInProgress);
						if (null !== newProps && null !== newProps.dehydrated) {
							if (null === current) {
								if (!type) throw Error(formatProdErrorMessage(318));
								type = workInProgress.memoizedState;
								type = null !== type ? type.dehydrated : null;
								if (!type) throw Error(formatProdErrorMessage(317));
								type[internalInstanceKey] = workInProgress;
							} else resetHydrationState(), 0 === (workInProgress.flags & 128) && (workInProgress.memoizedState = null), workInProgress.flags |= 4;
							bubbleProperties(workInProgress);
							type = !1;
						} else type = upgradeHydrationErrorsToRecoverable(), null !== current && null !== current.memoizedState && (current.memoizedState.hydrationErrors = type), type = !0;
						if (!type) {
							if (workInProgress.flags & 256) return popSuspenseHandler(workInProgress), workInProgress;
							popSuspenseHandler(workInProgress);
							return null;
						}
					}
					popSuspenseHandler(workInProgress);
					if (0 !== (workInProgress.flags & 128)) return workInProgress.lanes = renderLanes, workInProgress;
					renderLanes = null !== newProps;
					current = null !== current && null !== current.memoizedState;
					renderLanes && (newProps = workInProgress.child, type = null, null !== newProps.alternate && null !== newProps.alternate.memoizedState && null !== newProps.alternate.memoizedState.cachePool && (type = newProps.alternate.memoizedState.cachePool.pool), nextResource = null, null !== newProps.memoizedState && null !== newProps.memoizedState.cachePool && (nextResource = newProps.memoizedState.cachePool.pool), nextResource !== type && (newProps.flags |= 2048));
					renderLanes !== current && renderLanes && (workInProgress.child.flags |= 8192);
					scheduleRetryEffect(workInProgress, workInProgress.updateQueue);
					bubbleProperties(workInProgress);
					return null;
				case 4: return popHostContainer(), null === current && listenToAllSupportedEvents(workInProgress.stateNode.containerInfo), workInProgress.flags |= 67108864, bubbleProperties(workInProgress), null;
				case 10: return popProvider(workInProgress.type), bubbleProperties(workInProgress), null;
				case 19:
					popSuspenseListContext(workInProgress);
					newProps = workInProgress.memoizedState;
					if (null === newProps) return bubbleProperties(workInProgress), null;
					type = 0 !== (workInProgress.flags & 128);
					nextResource = newProps.rendering;
					if (null === nextResource) if (type) cutOffTailIfNeeded(newProps, !1);
					else {
						if (0 !== workInProgressRootExitStatus || null !== current && 0 !== (current.flags & 128)) for (current = workInProgress.child; null !== current;) {
							nextResource = findFirstSuspended(current);
							if (null !== nextResource) {
								workInProgress.flags |= 128;
								cutOffTailIfNeeded(newProps, !1);
								current = nextResource.updateQueue;
								workInProgress.updateQueue = current;
								scheduleRetryEffect(workInProgress, current);
								workInProgress.subtreeFlags = 0;
								current = renderLanes;
								for (renderLanes = workInProgress.child; null !== renderLanes;) resetWorkInProgress(renderLanes, current), renderLanes = renderLanes.sibling;
								pushSuspenseListContext(workInProgress, suspenseStackCursor.current & 1 | 2);
								isHydrating && pushTreeFork(workInProgress, newProps.treeForkCount);
								return workInProgress.child;
							}
							current = current.sibling;
						}
						null !== newProps.tail && now() > workInProgressRootRenderTargetTime && (workInProgress.flags |= 128, type = !0, cutOffTailIfNeeded(newProps, !1), workInProgress.lanes = 4194304);
					}
					else {
						if (!type) if (current = findFirstSuspended(nextResource), null !== current) {
							if (workInProgress.flags |= 128, type = !0, current = current.updateQueue, workInProgress.updateQueue = current, scheduleRetryEffect(workInProgress, current), cutOffTailIfNeeded(newProps, !0), null === newProps.tail && "collapsed" !== newProps.tailMode && "visible" !== newProps.tailMode && !nextResource.alternate && !isHydrating) return bubbleProperties(workInProgress), null;
						} else 2 * now() - newProps.renderingStartTime > workInProgressRootRenderTargetTime && 536870912 !== renderLanes && (workInProgress.flags |= 128, type = !0, cutOffTailIfNeeded(newProps, !1), workInProgress.lanes = 4194304);
						newProps.isBackwards ? (nextResource.sibling = workInProgress.child, workInProgress.child = nextResource) : (current = newProps.last, null !== current ? current.sibling = nextResource : workInProgress.child = nextResource, newProps.last = nextResource);
					}
					if (null !== newProps.tail) {
						current = newProps.tail;
						a: {
							for (renderLanes = current; null !== renderLanes;) {
								if (null !== renderLanes.alternate) {
									renderLanes = !1;
									break a;
								}
								renderLanes = renderLanes.sibling;
							}
							renderLanes = !0;
						}
						newProps.rendering = current;
						newProps.tail = current.sibling;
						newProps.renderingStartTime = now();
						current.sibling = null;
						nextResource = suspenseStackCursor.current;
						nextResource = type ? nextResource & 1 | 2 : nextResource & 1;
						"visible" === newProps.tailMode || "collapsed" === newProps.tailMode || !renderLanes || isHydrating ? pushSuspenseListContext(workInProgress, nextResource) : (renderLanes = nextResource, push(suspenseHandlerStackCursor, workInProgress), push(suspenseStackCursor, renderLanes), null === shellBoundary && (shellBoundary = workInProgress));
						isHydrating && pushTreeFork(workInProgress, newProps.treeForkCount);
						return current;
					}
					bubbleProperties(workInProgress);
					return null;
				case 22:
				case 23: return popSuspenseHandler(workInProgress), popHiddenContext(), newProps = null !== workInProgress.memoizedState, null !== current ? null !== current.memoizedState !== newProps && (workInProgress.flags |= 8192) : newProps && (workInProgress.flags |= 8192), newProps ? 0 !== (renderLanes & 536870912) && 0 === (workInProgress.flags & 128) && (bubbleProperties(workInProgress), workInProgress.subtreeFlags & 6 && (workInProgress.flags |= 8192)) : bubbleProperties(workInProgress), renderLanes = workInProgress.updateQueue, null !== renderLanes && scheduleRetryEffect(workInProgress, renderLanes.retryQueue), renderLanes = null, null !== current && null !== current.memoizedState && null !== current.memoizedState.cachePool && (renderLanes = current.memoizedState.cachePool.pool), newProps = null, null !== workInProgress.memoizedState && null !== workInProgress.memoizedState.cachePool && (newProps = workInProgress.memoizedState.cachePool.pool), newProps !== renderLanes && (workInProgress.flags |= 2048), null !== current && pop(resumedCache), null;
				case 24: return renderLanes = null, null !== current && (renderLanes = current.memoizedState.cache), workInProgress.memoizedState.cache !== renderLanes && (workInProgress.flags |= 2048), popProvider(CacheContext), bubbleProperties(workInProgress), null;
				case 25: return null;
				case 30: return workInProgress.flags |= 33554432, bubbleProperties(workInProgress), null;
			}
			throw Error(formatProdErrorMessage(156, workInProgress.tag));
		}
		function unwindWork(current, workInProgress) {
			popTreeContext(workInProgress);
			switch (workInProgress.tag) {
				case 1: return current = workInProgress.flags, current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
				case 3: return popProvider(CacheContext), popHostContainer(), current = workInProgress.flags, 0 !== (current & 65536) && 0 === (current & 128) ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
				case 26:
				case 27:
				case 5: return popHostContext(workInProgress), null;
				case 31:
					if (null !== workInProgress.memoizedState) {
						popSuspenseHandler(workInProgress);
						if (null === workInProgress.alternate) throw Error(formatProdErrorMessage(340));
						resetHydrationState();
					}
					current = workInProgress.flags;
					return current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
				case 13:
					popSuspenseHandler(workInProgress);
					current = workInProgress.memoizedState;
					if (null !== current && null !== current.dehydrated) {
						if (null === workInProgress.alternate) throw Error(formatProdErrorMessage(340));
						resetHydrationState();
					}
					current = workInProgress.flags;
					return current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
				case 19: return popSuspenseListContext(workInProgress), current = workInProgress.flags, current & 65536 ? (workInProgress.flags = current & -65537 | 128, current = workInProgress.memoizedState, null !== current && (current.rendering = null, current.tail = null), workInProgress.flags |= 4, workInProgress) : null;
				case 4: return popHostContainer(), null;
				case 10: return popProvider(workInProgress.type), null;
				case 22:
				case 23: return popSuspenseHandler(workInProgress), popHiddenContext(), null !== current && pop(resumedCache), current = workInProgress.flags, current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
				case 24: return popProvider(CacheContext), null;
				case 25: return null;
				default: return null;
			}
		}
		function unwindInterruptedWork(current, interruptedWork) {
			popTreeContext(interruptedWork);
			switch (interruptedWork.tag) {
				case 3:
					popProvider(CacheContext);
					popHostContainer();
					break;
				case 26:
				case 27:
				case 5:
					popHostContext(interruptedWork);
					break;
				case 4:
					popHostContainer();
					break;
				case 31:
					null !== interruptedWork.memoizedState && popSuspenseHandler(interruptedWork);
					break;
				case 13:
					popSuspenseHandler(interruptedWork);
					break;
				case 19:
					popSuspenseListContext(interruptedWork);
					break;
				case 10:
					popProvider(interruptedWork.type);
					break;
				case 22:
				case 23:
					popSuspenseHandler(interruptedWork);
					popHiddenContext();
					null !== current && pop(resumedCache);
					break;
				case 24: popProvider(CacheContext);
			}
		}
		function commitHookEffectListMount(flags, finishedWork) {
			try {
				var updateQueue = finishedWork.updateQueue, lastEffect = null !== updateQueue ? updateQueue.lastEffect : null;
				if (null !== lastEffect) {
					var firstEffect = lastEffect.next;
					updateQueue = firstEffect;
					do {
						if ((updateQueue.tag & flags) === flags) {
							lastEffect = void 0;
							var create = updateQueue.create, inst = updateQueue.inst;
							lastEffect = create();
							inst.destroy = lastEffect;
						}
						updateQueue = updateQueue.next;
					} while (updateQueue !== firstEffect);
				}
			} catch (error) {
				captureCommitPhaseError(finishedWork, finishedWork.return, error);
			}
		}
		function commitHookEffectListUnmount(flags, finishedWork, nearestMountedAncestor$jscomp$0) {
			try {
				var updateQueue = finishedWork.updateQueue, lastEffect = null !== updateQueue ? updateQueue.lastEffect : null;
				if (null !== lastEffect) {
					var firstEffect = lastEffect.next;
					updateQueue = firstEffect;
					do {
						if ((updateQueue.tag & flags) === flags) {
							var inst = updateQueue.inst, destroy = inst.destroy;
							if (void 0 !== destroy) {
								inst.destroy = void 0;
								lastEffect = finishedWork;
								var nearestMountedAncestor = nearestMountedAncestor$jscomp$0, destroy_ = destroy;
								try {
									destroy_();
								} catch (error) {
									captureCommitPhaseError(lastEffect, nearestMountedAncestor, error);
								}
							}
						}
						updateQueue = updateQueue.next;
					} while (updateQueue !== firstEffect);
				}
			} catch (error) {
				captureCommitPhaseError(finishedWork, finishedWork.return, error);
			}
		}
		function commitClassCallbacks(finishedWork) {
			var updateQueue = finishedWork.updateQueue;
			if (null !== updateQueue) {
				var instance = finishedWork.stateNode;
				try {
					commitCallbacks(updateQueue, instance);
				} catch (error) {
					captureCommitPhaseError(finishedWork, finishedWork.return, error);
				}
			}
		}
		function safelyCallComponentWillUnmount(current, nearestMountedAncestor, instance) {
			instance.props = resolveClassComponentProps(current.type, current.memoizedProps);
			instance.state = current.memoizedState;
			try {
				instance.componentWillUnmount();
			} catch (error) {
				captureCommitPhaseError(current, nearestMountedAncestor, error);
			}
		}
		function safelyAttachRef(current, nearestMountedAncestor) {
			try {
				var ref = current.ref;
				if (null !== ref) {
					switch (current.tag) {
						case 26:
						case 27:
						case 5:
							var instanceToUse = current.stateNode;
							break;
						case 30:
							var instance = current.stateNode, name = getViewTransitionName(current.memoizedProps, instance);
							if (null === instance.ref || instance.ref.name !== name) instance.ref = createViewTransitionInstance(name);
							instanceToUse = instance.ref;
							break;
						case 7:
							if (null === current.stateNode) {
								var fragmentInstance = new FragmentInstance(current);
								traverseVisibleInstancesAndTextInstances(current.child, !1, addFragmentHandleToFiber, fragmentInstance, void 0, void 0);
								current.stateNode = fragmentInstance;
							}
							instanceToUse = current.stateNode;
							break;
						default: instanceToUse = current.stateNode;
					}
					"function" === typeof ref ? current.refCleanup = ref(instanceToUse) : ref.current = instanceToUse;
				}
			} catch (error) {
				captureCommitPhaseError(current, nearestMountedAncestor, error);
			}
		}
		function safelyDetachRef(current, nearestMountedAncestor) {
			var ref = current.ref, refCleanup = current.refCleanup;
			if (null !== ref) if ("function" === typeof refCleanup) try {
				refCleanup();
			} catch (error) {
				captureCommitPhaseError(current, nearestMountedAncestor, error);
			} finally {
				current.refCleanup = null, current = current.alternate, null != current && (current.refCleanup = null);
			}
			else if ("function" === typeof ref) try {
				ref(null);
			} catch (error$148) {
				captureCommitPhaseError(current, nearestMountedAncestor, error$148);
			}
			else ref.current = null;
		}
		function commitNewChildToFragmentInstances(fiber, parentFragmentInstances) {
			if ((5 === fiber.tag || 27 === fiber.tag || 6 === fiber.tag) && null === fiber.alternate && null !== parentFragmentInstances) for (var i = 0; i < parentFragmentInstances.length; i++) commitNewChildToFragmentInstance(fiber.stateNode, parentFragmentInstances[i]);
		}
		function commitFragmentInstanceInsertionEffects(fiber) {
			for (var parent = fiber.return; null !== parent;) {
				isFragmentInstanceParent(parent) && commitNewChildToFragmentInstance(fiber.stateNode, parent.stateNode);
				if (isFragmentInstanceHostBoundary(parent)) break;
				parent = parent.return;
			}
		}
		function commitFragmentInstanceDeletionEffects(fiber) {
			for (var parent = fiber.return; null !== parent;) {
				isFragmentInstanceParent(parent) && deleteChildFromFragmentInstance(fiber.stateNode, parent.stateNode);
				if (isFragmentInstanceHostBoundary(parent)) break;
				parent = parent.return;
			}
		}
		function isFragmentInstanceHostBoundary(fiber) {
			return 5 === fiber.tag || 3 === fiber.tag || 27 === fiber.tag;
		}
		function isFragmentInstanceParent(fiber) {
			return fiber && 7 === fiber.tag && null !== fiber.stateNode;
		}
		function commitHostMount(finishedWork) {
			var type = finishedWork.type, props = finishedWork.memoizedProps, instance = finishedWork.stateNode;
			try {
				a: switch (type) {
					case "button":
					case "input":
					case "select":
					case "textarea":
						props.autoFocus && instance.focus();
						break a;
					case "img": props.src ? instance.src = props.src : props.srcSet && (instance.srcset = props.srcSet);
				}
			} catch (error) {
				captureCommitPhaseError(finishedWork, finishedWork.return, error);
			}
		}
		function commitHostUpdate(finishedWork, newProps, oldProps) {
			try {
				var domElement = finishedWork.stateNode;
				updateProperties(domElement, finishedWork.type, oldProps, newProps);
				domElement[internalPropsKey] = newProps;
			} catch (error) {
				captureCommitPhaseError(finishedWork, finishedWork.return, error);
			}
		}
		function isHostParent(fiber) {
			return 5 === fiber.tag || 3 === fiber.tag || 26 === fiber.tag || 27 === fiber.tag && isSingletonScope(fiber.type) || 4 === fiber.tag;
		}
		function getHostSibling(fiber) {
			a: for (;;) {
				for (; null === fiber.sibling;) {
					if (null === fiber.return || isHostParent(fiber.return)) return null;
					fiber = fiber.return;
				}
				fiber.sibling.return = fiber.return;
				for (fiber = fiber.sibling; 5 !== fiber.tag && 6 !== fiber.tag && 18 !== fiber.tag;) {
					if (27 === fiber.tag && isSingletonScope(fiber.type)) continue a;
					if (fiber.flags & 2) continue a;
					if (null === fiber.child || 4 === fiber.tag) continue a;
					else fiber.child.return = fiber, fiber = fiber.child;
				}
				if (!(fiber.flags & 2)) return fiber.stateNode;
			}
		}
		function insertOrAppendPlacementNodeIntoContainer(node, before, parent, parentFragmentInstances) {
			var tag = node.tag;
			if (5 === tag || 6 === tag) tag = node.stateNode, before ? (9 === parent.nodeType ? parent.body : "HTML" === parent.nodeName ? parent.ownerDocument.body : parent).insertBefore(tag, before) : (before = 9 === parent.nodeType ? parent.body : "HTML" === parent.nodeName ? parent.ownerDocument.body : parent, before.appendChild(tag), parent = parent._reactRootContainer, null !== parent && void 0 !== parent || null !== before.onclick || (before.onclick = noop$1)), commitNewChildToFragmentInstances(node, parentFragmentInstances), viewTransitionMutationContext = !0;
			else if (4 !== tag && (27 === tag && (commitNewChildToFragmentInstances(node, parentFragmentInstances), parentFragmentInstances = null, isSingletonScope(node.type) && (parent = node.stateNode, before = null)), node = node.child, null !== node)) for (insertOrAppendPlacementNodeIntoContainer(node, before, parent, parentFragmentInstances), node = node.sibling; null !== node;) insertOrAppendPlacementNodeIntoContainer(node, before, parent, parentFragmentInstances), node = node.sibling;
		}
		function insertOrAppendPlacementNode(node, before, parent, parentFragmentInstances) {
			var tag = node.tag;
			if (5 === tag || 6 === tag) tag = node.stateNode, before ? parent.insertBefore(tag, before) : parent.appendChild(tag), commitNewChildToFragmentInstances(node, parentFragmentInstances), viewTransitionMutationContext = !0;
			else if (4 !== tag && (27 === tag && (commitNewChildToFragmentInstances(node, parentFragmentInstances), parentFragmentInstances = null, isSingletonScope(node.type) && (parent = node.stateNode)), node = node.child, null !== node)) for (insertOrAppendPlacementNode(node, before, parent, parentFragmentInstances), node = node.sibling; null !== node;) insertOrAppendPlacementNode(node, before, parent, parentFragmentInstances), node = node.sibling;
		}
		function commitHostSingletonAcquisition(finishedWork) {
			var singleton = finishedWork.stateNode, props = finishedWork.memoizedProps;
			try {
				for (var type = finishedWork.type, attributes = singleton.attributes; attributes.length;) singleton.removeAttributeNode(attributes[0]);
				setInitialProperties(singleton, type, props);
				singleton[internalInstanceKey] = finishedWork;
				singleton[internalPropsKey] = props;
			} catch (error) {
				captureCommitPhaseError(finishedWork, finishedWork.return, error);
			}
		}
		var shouldStartViewTransition = !1;
		var appearingViewTransitions = null;
		function trackEnterViewTransitions(placement) {
			if (30 === placement.tag || 0 !== (placement.subtreeFlags & 33554432)) shouldStartViewTransition = !0;
		}
		var viewTransitionCancelableChildren = null;
		function pushViewTransitionCancelableScope() {
			var prevChildren = viewTransitionCancelableChildren;
			viewTransitionCancelableChildren = null;
			return prevChildren;
		}
		var viewTransitionHostInstanceIdx = 0;
		function applyViewTransitionToHostInstances(fiber, name, className, collectMeasurements, stopAtNestedViewTransitions) {
			viewTransitionHostInstanceIdx = 0;
			return applyViewTransitionToHostInstancesRecursive(fiber.child, name, className, collectMeasurements, stopAtNestedViewTransitions);
		}
		function applyViewTransitionToHostInstancesRecursive(child, name, className, collectMeasurements, stopAtNestedViewTransitions) {
			for (var inViewport = !1; null !== child;) {
				if (5 === child.tag) {
					var instance = child.stateNode;
					if (null !== collectMeasurements) {
						var measurement = measureInstance(instance);
						collectMeasurements.push(measurement);
						measurement.view && (inViewport = !0);
					} else inViewport || measureInstance(instance).view && (inViewport = !0);
					shouldStartViewTransition = !0;
					applyViewTransitionName(instance, 0 === viewTransitionHostInstanceIdx ? name : name + "_" + viewTransitionHostInstanceIdx, className);
					viewTransitionHostInstanceIdx++;
				} else if (22 !== child.tag || null === child.memoizedState) 30 === child.tag && stopAtNestedViewTransitions || applyViewTransitionToHostInstancesRecursive(child.child, name, className, collectMeasurements, stopAtNestedViewTransitions) && (inViewport = !0);
				child = child.sibling;
			}
			return inViewport;
		}
		function restoreViewTransitionOnHostInstances(child, stopAtNestedViewTransitions) {
			for (; null !== child;) {
				if (5 === child.tag) restoreViewTransitionName(child.stateNode, child.memoizedProps);
				else if (22 !== child.tag || null === child.memoizedState) 30 === child.tag && stopAtNestedViewTransitions || restoreViewTransitionOnHostInstances(child.child, stopAtNestedViewTransitions);
				child = child.sibling;
			}
		}
		function commitAppearingPairViewTransitions(placement) {
			if (0 !== (placement.subtreeFlags & 18874368)) for (placement = placement.child; null !== placement;) {
				if (22 !== placement.tag || null === placement.memoizedState) {
					if (commitAppearingPairViewTransitions(placement), 30 === placement.tag && 0 !== (placement.flags & 18874368) && placement.stateNode.paired) {
						var props = placement.memoizedProps;
						if (null == props.name || "auto" === props.name) throw Error(formatProdErrorMessage(544));
						var name = props.name;
						props = getViewTransitionClassName(props.default, props.share);
						"none" !== props && (applyViewTransitionToHostInstances(placement, name, props, null, !1) || restoreViewTransitionOnHostInstances(placement.child, !1));
					}
				}
				placement = placement.sibling;
			}
		}
		function commitEnterViewTransitions(placement, gesture) {
			if (30 === placement.tag) {
				var state = placement.stateNode, props = placement.memoizedProps, name = getViewTransitionName(props, state), className = getViewTransitionClassName(props.default, state.paired ? props.share : props.enter);
				"none" !== className ? applyViewTransitionToHostInstances(placement, name, className, null, !1) ? (commitAppearingPairViewTransitions(placement), state.paired || gesture || scheduleViewTransitionEvent(placement, props.onEnter)) : restoreViewTransitionOnHostInstances(placement.child, !1) : commitAppearingPairViewTransitions(placement);
			} else if (0 !== (placement.subtreeFlags & 33554432)) for (placement = placement.child; null !== placement;) commitEnterViewTransitions(placement, gesture), placement = placement.sibling;
			else commitAppearingPairViewTransitions(placement);
		}
		function commitDeletedPairViewTransitions(deletion) {
			if (null !== appearingViewTransitions && 0 !== appearingViewTransitions.size) {
				var pairs = appearingViewTransitions;
				if (0 !== (deletion.subtreeFlags & 18874368)) for (deletion = deletion.child; null !== deletion;) {
					if (22 !== deletion.tag || null === deletion.memoizedState) {
						if (30 === deletion.tag && 0 !== (deletion.flags & 18874368)) {
							var props = deletion.memoizedProps, name = props.name;
							if (null != name && "auto" !== name) {
								var pair = pairs.get(name);
								if (void 0 !== pair) {
									var className = getViewTransitionClassName(props.default, props.share);
									"none" !== className && (applyViewTransitionToHostInstances(deletion, name, className, null, !1) ? (className = deletion.stateNode, pair.paired = className, className.paired = pair, scheduleViewTransitionEvent(deletion, props.onShare)) : restoreViewTransitionOnHostInstances(deletion.child, !1));
									pairs.delete(name);
									if (0 === pairs.size) break;
								}
							}
						}
						commitDeletedPairViewTransitions(deletion);
					}
					deletion = deletion.sibling;
				}
			}
		}
		function commitExitViewTransitions(deletion) {
			if (30 === deletion.tag) {
				var props = deletion.memoizedProps, name = getViewTransitionName(props, deletion.stateNode), pair = null !== appearingViewTransitions ? appearingViewTransitions.get(name) : void 0, className = getViewTransitionClassName(props.default, void 0 !== pair ? props.share : props.exit);
				"none" !== className && (applyViewTransitionToHostInstances(deletion, name, className, null, !1) ? void 0 !== pair ? (className = deletion.stateNode, pair.paired = className, className.paired = pair, appearingViewTransitions.delete(name), scheduleViewTransitionEvent(deletion, props.onShare)) : scheduleViewTransitionEvent(deletion, props.onExit) : restoreViewTransitionOnHostInstances(deletion.child, !1));
				null !== appearingViewTransitions && commitDeletedPairViewTransitions(deletion);
			} else if (0 !== (deletion.subtreeFlags & 33554432)) for (deletion = deletion.child; null !== deletion;) commitExitViewTransitions(deletion), deletion = deletion.sibling;
			else null !== appearingViewTransitions && commitDeletedPairViewTransitions(deletion);
		}
		function commitNestedViewTransitions(changedParent) {
			for (changedParent = changedParent.child; null !== changedParent;) {
				if (30 === changedParent.tag) {
					var props = changedParent.memoizedProps, name = getViewTransitionName(props, changedParent.stateNode);
					props = getViewTransitionClassName(props.default, props.update);
					changedParent.flags &= -5;
					"none" !== props && applyViewTransitionToHostInstances(changedParent, name, props, changedParent.memoizedState = [], !1);
				} else 0 !== (changedParent.subtreeFlags & 33554432) && commitNestedViewTransitions(changedParent);
				changedParent = changedParent.sibling;
			}
		}
		function restorePairedViewTransitions(parent) {
			if (0 !== (parent.subtreeFlags & 18874368)) for (parent = parent.child; null !== parent;) {
				if (22 !== parent.tag || null === parent.memoizedState) {
					if (30 === parent.tag && 0 !== (parent.flags & 18874368)) {
						var instance = parent.stateNode;
						null !== instance.paired && (instance.paired = null, restoreViewTransitionOnHostInstances(parent.child, !1));
					}
					restorePairedViewTransitions(parent);
				}
				parent = parent.sibling;
			}
		}
		function restoreEnterOrExitViewTransitions(fiber) {
			if (30 === fiber.tag) fiber.stateNode.paired = null, restoreViewTransitionOnHostInstances(fiber.child, !1), restorePairedViewTransitions(fiber);
			else if (0 !== (fiber.subtreeFlags & 33554432)) for (fiber = fiber.child; null !== fiber;) restoreEnterOrExitViewTransitions(fiber), fiber = fiber.sibling;
			else restorePairedViewTransitions(fiber);
		}
		function restoreNestedViewTransitions(changedParent) {
			for (changedParent = changedParent.child; null !== changedParent;) 30 === changedParent.tag ? restoreViewTransitionOnHostInstances(changedParent.child, !1) : 0 !== (changedParent.subtreeFlags & 33554432) && restoreNestedViewTransitions(changedParent), changedParent = changedParent.sibling;
		}
		function measureViewTransitionHostInstancesRecursive(parentViewTransition, child, newName, oldName, className, previousMeasurements, stopAtNestedViewTransitions) {
			for (var inViewport = !1; null !== child;) {
				if (5 === child.tag) {
					var instance = child.stateNode;
					if (null !== previousMeasurements && viewTransitionHostInstanceIdx < previousMeasurements.length) {
						var previousMeasurement = previousMeasurements[viewTransitionHostInstanceIdx], nextMeasurement = measureInstance(instance);
						if (previousMeasurement.view || nextMeasurement.view) inViewport = !0;
						var JSCompiler_temp;
						if (JSCompiler_temp = 0 === (parentViewTransition.flags & 4)) if (nextMeasurement.clip) JSCompiler_temp = !0;
						else {
							JSCompiler_temp = previousMeasurement.rect;
							var newRect = nextMeasurement.rect;
							JSCompiler_temp = JSCompiler_temp.y !== newRect.y || JSCompiler_temp.x !== newRect.x || JSCompiler_temp.height !== newRect.height || JSCompiler_temp.width !== newRect.width;
						}
						JSCompiler_temp && (parentViewTransition.flags |= 4);
						nextMeasurement.abs ? nextMeasurement = !previousMeasurement.abs : (previousMeasurement = previousMeasurement.rect, nextMeasurement = nextMeasurement.rect, nextMeasurement = previousMeasurement.height !== nextMeasurement.height || previousMeasurement.width !== nextMeasurement.width);
						nextMeasurement && (parentViewTransition.flags |= 32);
					} else parentViewTransition.flags |= 32;
					0 !== (parentViewTransition.flags & 4) && applyViewTransitionName(instance, 0 === viewTransitionHostInstanceIdx ? newName : newName + "_" + viewTransitionHostInstanceIdx, className);
					inViewport && 0 !== (parentViewTransition.flags & 4) || (null === viewTransitionCancelableChildren && (viewTransitionCancelableChildren = []), viewTransitionCancelableChildren.push(instance, 0 === viewTransitionHostInstanceIdx ? oldName : oldName + "_" + viewTransitionHostInstanceIdx, child.memoizedProps));
					viewTransitionHostInstanceIdx++;
				} else if (22 !== child.tag || null === child.memoizedState) 30 === child.tag && stopAtNestedViewTransitions ? parentViewTransition.flags |= child.flags & 32 : measureViewTransitionHostInstancesRecursive(parentViewTransition, child.child, newName, oldName, className, previousMeasurements, stopAtNestedViewTransitions) && (inViewport = !0);
				child = child.sibling;
			}
			return inViewport;
		}
		function measureNestedViewTransitions(changedParent, gesture) {
			for (changedParent = changedParent.child; null !== changedParent;) {
				if (30 === changedParent.tag) {
					var props = changedParent.memoizedProps, state = changedParent.stateNode, name = getViewTransitionName(props, state), className = getViewTransitionClassName(props.default, props.update);
					if (gesture) {
						state = state.clones;
						var previousMeasurements = null === state ? null : state.map(measureClonedInstance);
					} else previousMeasurements = changedParent.memoizedState, changedParent.memoizedState = null;
					state = changedParent;
					var child = changedParent.child;
					viewTransitionHostInstanceIdx = 0;
					name = measureViewTransitionHostInstancesRecursive(state, child, name, name, className, previousMeasurements, !1);
					0 !== (changedParent.flags & 4) && name && (gesture || scheduleViewTransitionEvent(changedParent, props.onUpdate));
				} else 0 !== (changedParent.subtreeFlags & 33554432) && measureNestedViewTransitions(changedParent, gesture);
				changedParent = changedParent.sibling;
			}
		}
		var offscreenSubtreeIsHidden = !1;
		var offscreenSubtreeWasHidden = !1;
		var offscreenDirectParentIsHidden = !1;
		var needsFormReset = !1;
		var PossiblyWeakSet = "function" === typeof WeakSet ? WeakSet : Set;
		var nextEffect = null;
		var viewTransitionContextChanged = !1;
		var inUpdateViewTransition = !1;
		var rootViewTransitionAffected = !1;
		var rootViewTransitionNameCanceled = !1;
		function commitBeforeMutationEffects(root, firstChild, committedLanes) {
			root = root.containerInfo;
			eventsEnabled = _enabled;
			root = getActiveElementDeep(root);
			if (hasSelectionCapabilities(root)) {
				if ("selectionStart" in root) var JSCompiler_temp = {
					start: root.selectionStart,
					end: root.selectionEnd
				};
				else a: {
					JSCompiler_temp = (JSCompiler_temp = root.ownerDocument) && JSCompiler_temp.defaultView || window;
					var selection = JSCompiler_temp.getSelection && JSCompiler_temp.getSelection();
					if (selection && 0 !== selection.rangeCount) {
						JSCompiler_temp = selection.anchorNode;
						var anchorOffset = selection.anchorOffset, focusNode = selection.focusNode;
						selection = selection.focusOffset;
						try {
							JSCompiler_temp.nodeType, focusNode.nodeType;
						} catch (e$21) {
							JSCompiler_temp = null;
							break a;
						}
						var length = 0, start = -1, end = -1, indexWithinAnchor = 0, indexWithinFocus = 0, node = root, parentNode = null;
						b: for (;;) {
							for (var next;;) {
								node !== JSCompiler_temp || 0 !== anchorOffset && 3 !== node.nodeType || (start = length + anchorOffset);
								node !== focusNode || 0 !== selection && 3 !== node.nodeType || (end = length + selection);
								3 === node.nodeType && (length += node.nodeValue.length);
								if (null === (next = node.firstChild)) break;
								parentNode = node;
								node = next;
							}
							for (;;) {
								if (node === root) break b;
								parentNode === JSCompiler_temp && ++indexWithinAnchor === anchorOffset && (start = length);
								parentNode === focusNode && ++indexWithinFocus === selection && (end = length);
								if (null !== (next = node.nextSibling)) break;
								node = parentNode;
								parentNode = node.parentNode;
							}
							node = next;
						}
						JSCompiler_temp = -1 === start || -1 === end ? null : {
							start,
							end
						};
					} else JSCompiler_temp = null;
				}
				JSCompiler_temp = JSCompiler_temp || {
					start: 0,
					end: 0
				};
			} else JSCompiler_temp = null;
			selectionInformation = {
				focusedElem: root,
				selectionRange: JSCompiler_temp
			};
			_enabled = !1;
			committedLanes = (committedLanes & 335544064) === committedLanes;
			nextEffect = firstChild;
			for (firstChild = committedLanes ? 9270 : 1024; null !== nextEffect;) {
				root = nextEffect;
				if (committedLanes && (JSCompiler_temp = root.deletions, null !== JSCompiler_temp)) for (anchorOffset = 0; anchorOffset < JSCompiler_temp.length; anchorOffset++) committedLanes && commitExitViewTransitions(JSCompiler_temp[anchorOffset]);
				if (null === root.alternate && 0 !== (root.flags & 2)) committedLanes && trackEnterViewTransitions(root), commitBeforeMutationEffects_complete(committedLanes);
				else {
					if (22 === root.tag) {
						if (JSCompiler_temp = root.alternate, null !== root.memoizedState) {
							null !== JSCompiler_temp && null === JSCompiler_temp.memoizedState && committedLanes && commitExitViewTransitions(JSCompiler_temp);
							commitBeforeMutationEffects_complete(committedLanes);
							continue;
						} else if (null !== JSCompiler_temp && null !== JSCompiler_temp.memoizedState) {
							committedLanes && trackEnterViewTransitions(root);
							commitBeforeMutationEffects_complete(committedLanes);
							continue;
						}
					}
					JSCompiler_temp = root.child;
					0 !== (root.subtreeFlags & firstChild) && null !== JSCompiler_temp ? (JSCompiler_temp.return = root, nextEffect = JSCompiler_temp) : (committedLanes && commitNestedViewTransitions(root), commitBeforeMutationEffects_complete(committedLanes));
				}
			}
			appearingViewTransitions = null;
		}
		function commitBeforeMutationEffects_complete(isViewTransitionEligible$jscomp$0) {
			for (; null !== nextEffect;) {
				var fiber = nextEffect, isViewTransitionEligible = isViewTransitionEligible$jscomp$0, current = fiber.alternate, flags = fiber.flags;
				switch (fiber.tag) {
					case 0:
					case 11:
					case 15: break;
					case 1:
						if (0 !== (flags & 1024) && null !== current) {
							isViewTransitionEligible = void 0;
							flags = current.memoizedProps;
							current = current.memoizedState;
							var instance = fiber.stateNode;
							try {
								var resolvedPrevProps = resolveClassComponentProps(fiber.type, flags);
								isViewTransitionEligible = instance.getSnapshotBeforeUpdate(resolvedPrevProps, current);
								instance.__reactInternalSnapshotBeforeUpdate = isViewTransitionEligible;
							} catch (error) {
								captureCommitPhaseError(fiber, fiber.return, error);
							}
						}
						break;
					case 3:
						if (0 !== (flags & 1024)) {
							if (current = fiber.stateNode.containerInfo, isViewTransitionEligible = current.nodeType, 9 === isViewTransitionEligible) clearContainerSparingly(current);
							else if (1 === isViewTransitionEligible) switch (current.nodeName) {
								case "HEAD":
								case "HTML":
								case "BODY":
									clearContainerSparingly(current);
									break;
								default: current.textContent = "";
							}
						}
						break;
					case 5:
					case 26:
					case 27:
					case 6:
					case 4:
					case 17: break;
					case 30:
						isViewTransitionEligible && null !== current && (isViewTransitionEligible = getViewTransitionName(current.memoizedProps, current.stateNode), flags = fiber.memoizedProps, flags = getViewTransitionClassName(flags.default, flags.update), "none" !== flags && applyViewTransitionToHostInstances(current, isViewTransitionEligible, flags, current.memoizedState = [], !0));
						break;
					default: if (0 !== (flags & 1024)) throw Error(formatProdErrorMessage(163));
				}
				current = fiber.sibling;
				if (null !== current) {
					current.return = fiber.return;
					nextEffect = current;
					break;
				}
				nextEffect = fiber.return;
			}
		}
		function commitLayoutEffectOnFiber(finishedRoot, current, finishedWork) {
			var flags = finishedWork.flags;
			switch (finishedWork.tag) {
				case 0:
				case 11:
				case 15:
					recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
					flags & 4 && commitHookEffectListMount(5, finishedWork);
					break;
				case 1:
					recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
					if (flags & 4) if (finishedRoot = finishedWork.stateNode, null === current) try {
						finishedRoot.componentDidMount();
					} catch (error) {
						captureCommitPhaseError(finishedWork, finishedWork.return, error);
					}
					else {
						var prevProps = resolveClassComponentProps(finishedWork.type, current.memoizedProps);
						current = current.memoizedState;
						try {
							finishedRoot.componentDidUpdate(prevProps, current, finishedRoot.__reactInternalSnapshotBeforeUpdate);
						} catch (error$146) {
							captureCommitPhaseError(finishedWork, finishedWork.return, error$146);
						}
					}
					flags & 64 && commitClassCallbacks(finishedWork);
					flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
					break;
				case 3:
					recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
					if (flags & 64 && (finishedRoot = finishedWork.updateQueue, null !== finishedRoot)) {
						current = null;
						if (null !== finishedWork.child) switch (finishedWork.child.tag) {
							case 27:
							case 5:
								current = finishedWork.child.stateNode;
								break;
							case 1: current = finishedWork.child.stateNode;
						}
						try {
							commitCallbacks(finishedRoot, current);
						} catch (error) {
							captureCommitPhaseError(finishedWork, finishedWork.return, error);
						}
					}
					break;
				case 27: null === current && flags & 4 && commitHostSingletonAcquisition(finishedWork);
				case 26:
				case 5:
					recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
					null === current && flags & 4 && commitHostMount(finishedWork);
					flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
					break;
				case 12:
					recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
					break;
				case 31:
					recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
					flags & 4 && commitActivityHydrationCallbacks(finishedRoot, finishedWork);
					break;
				case 13:
					recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
					flags & 4 && commitSuspenseHydrationCallbacks(finishedRoot, finishedWork);
					flags & 64 && (finishedRoot = finishedWork.memoizedState, null !== finishedRoot && (finishedRoot = finishedRoot.dehydrated, null !== finishedRoot && (finishedWork = retryDehydratedSuspenseBoundary.bind(null, finishedWork), registerSuspenseInstanceRetry(finishedRoot, finishedWork))));
					break;
				case 22:
					flags = null !== finishedWork.memoizedState || offscreenSubtreeIsHidden;
					if (!flags) {
						var newOffscreenSubtreeWasHidden = null !== current && null !== current.memoizedState || offscreenSubtreeWasHidden;
						current = offscreenSubtreeIsHidden;
						prevProps = offscreenSubtreeWasHidden;
						offscreenSubtreeIsHidden = flags;
						(offscreenSubtreeWasHidden = newOffscreenSubtreeWasHidden) && !prevProps ? (flags = 2, 0 !== (finishedWork.subtreeFlags & 8772) && (flags |= 1), recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, flags)) : recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
						offscreenSubtreeIsHidden = current;
						offscreenSubtreeWasHidden = prevProps;
					}
					break;
				case 30:
					recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
					flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
					break;
				case 7: flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
				default: recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
			}
		}
		function hideOrUnhideAllChildren(parentFiber, isHidden) {
			for (parentFiber = parentFiber.child; null !== parentFiber;) hideOrUnhideAllChildrenOnFiber(parentFiber, isHidden), parentFiber = parentFiber.sibling;
		}
		function hideOrUnhideAllChildrenOnFiber(fiber, isHidden) {
			switch (fiber.tag) {
				case 5:
				case 26:
					try {
						var instance = fiber.stateNode;
						if (isHidden) {
							var style = instance.style;
							"function" === typeof style.setProperty ? style.setProperty("display", "none", "important") : style.display = "none";
						} else {
							var instance$jscomp$0 = fiber.stateNode, styleProp = fiber.memoizedProps.style, display = void 0 !== styleProp && null !== styleProp && styleProp.hasOwnProperty("display") ? styleProp.display : null;
							instance$jscomp$0.style.display = null == display || "boolean" === typeof display ? "" : ("" + display).trim();
						}
					} catch (error) {
						captureCommitPhaseError(fiber, fiber.return, error);
					}
					hideOrUnhideNearestPortals(fiber, isHidden);
					break;
				case 6:
					try {
						fiber.stateNode.nodeValue = isHidden ? "" : fiber.memoizedProps, viewTransitionMutationContext = !0;
					} catch (error) {
						captureCommitPhaseError(fiber, fiber.return, error);
					}
					break;
				case 18:
					try {
						var instance$jscomp$1 = fiber.stateNode;
						isHidden ? hideOrUnhideDehydratedBoundary(instance$jscomp$1, !0) : hideOrUnhideDehydratedBoundary(fiber.stateNode, !1);
					} catch (error) {
						captureCommitPhaseError(fiber, fiber.return, error);
					}
					break;
				case 22:
				case 23:
					null === fiber.memoizedState && hideOrUnhideAllChildren(fiber, isHidden);
					break;
				default: hideOrUnhideAllChildren(fiber, isHidden);
			}
		}
		function hideOrUnhideNearestPortals(parentFiber, isHidden$jscomp$0) {
			if (parentFiber.subtreeFlags & 67108864) for (parentFiber = parentFiber.child; null !== parentFiber;) {
				a: {
					var fiber = parentFiber, isHidden = isHidden$jscomp$0;
					switch (fiber.tag) {
						case 4:
							hideOrUnhideAllChildrenOnFiber(fiber, isHidden);
							break a;
						case 22:
							null === fiber.memoizedState && hideOrUnhideNearestPortals(fiber, isHidden);
							break a;
						default: hideOrUnhideNearestPortals(fiber, isHidden);
					}
				}
				parentFiber = parentFiber.sibling;
			}
		}
		function detachFiberAfterEffects(fiber) {
			var alternate = fiber.alternate;
			null !== alternate && (fiber.alternate = null, detachFiberAfterEffects(alternate));
			fiber.child = null;
			fiber.deletions = null;
			fiber.sibling = null;
			5 === fiber.tag && (alternate = fiber.stateNode, null !== alternate && detachDeletedInstance(alternate));
			fiber.stateNode = null;
			fiber.return = null;
			fiber.dependencies = null;
			fiber.memoizedProps = null;
			fiber.memoizedState = null;
			fiber.pendingProps = null;
			fiber.stateNode = null;
			fiber.updateQueue = null;
		}
		var hostParent = null;
		var hostParentIsContainer = !1;
		function recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, parent) {
			for (parent = parent.child; null !== parent;) commitDeletionEffectsOnFiber(finishedRoot, nearestMountedAncestor, parent), parent = parent.sibling;
		}
		function commitDeletionEffectsOnFiber(finishedRoot, nearestMountedAncestor, deletedFiber) {
			if (injectedHook && "function" === typeof injectedHook.onCommitFiberUnmount) try {
				injectedHook.onCommitFiberUnmount(rendererID, deletedFiber);
			} catch (err) {}
			switch (deletedFiber.tag) {
				case 26:
					offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor);
					recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
					deletedFiber.memoizedState ? deletedFiber.memoizedState.count-- : deletedFiber.stateNode && !offscreenSubtreeWasHidden && (deletedFiber = deletedFiber.stateNode, deletedFiber.parentNode.removeChild(deletedFiber));
					break;
				case 27:
					offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor);
					commitFragmentInstanceDeletionEffects(deletedFiber);
					var prevHostParent = hostParent, prevHostParentIsContainer = hostParentIsContainer;
					isSingletonScope(deletedFiber.type) && (hostParent = deletedFiber.stateNode, hostParentIsContainer = !1);
					recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
					releaseSingletonInstance(deletedFiber.stateNode, deletedFiber.type, deletedFiber.memoizedProps);
					hostParent = prevHostParent;
					hostParentIsContainer = prevHostParentIsContainer;
					break;
				case 5: offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor), commitFragmentInstanceDeletionEffects(deletedFiber);
				case 6:
					6 === deletedFiber.tag && commitFragmentInstanceDeletionEffects(deletedFiber);
					prevHostParent = hostParent;
					prevHostParentIsContainer = hostParentIsContainer;
					hostParent = null;
					recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
					hostParent = prevHostParent;
					hostParentIsContainer = prevHostParentIsContainer;
					if (null !== hostParent) if (hostParentIsContainer) try {
						(9 === hostParent.nodeType ? hostParent.body : "HTML" === hostParent.nodeName ? hostParent.ownerDocument.body : hostParent).removeChild(deletedFiber.stateNode), viewTransitionMutationContext = !0;
					} catch (error) {
						captureCommitPhaseError(deletedFiber, nearestMountedAncestor, error);
					}
					else try {
						hostParent.removeChild(deletedFiber.stateNode), viewTransitionMutationContext = !0;
					} catch (error) {
						captureCommitPhaseError(deletedFiber, nearestMountedAncestor, error);
					}
					break;
				case 18:
					null !== hostParent && (hostParentIsContainer ? (finishedRoot = hostParent, clearHydrationBoundary(9 === finishedRoot.nodeType ? finishedRoot.body : "HTML" === finishedRoot.nodeName ? finishedRoot.ownerDocument.body : finishedRoot, deletedFiber.stateNode), retryIfBlockedOn(finishedRoot)) : clearHydrationBoundary(hostParent, deletedFiber.stateNode));
					break;
				case 4:
					prevHostParent = hostParent;
					prevHostParentIsContainer = hostParentIsContainer;
					hostParent = deletedFiber.stateNode.containerInfo;
					hostParentIsContainer = !0;
					recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
					hostParent = prevHostParent;
					hostParentIsContainer = prevHostParentIsContainer;
					break;
				case 0:
				case 11:
				case 14:
				case 15:
					commitHookEffectListUnmount(2, deletedFiber, nearestMountedAncestor);
					offscreenSubtreeWasHidden || commitHookEffectListUnmount(4, deletedFiber, nearestMountedAncestor);
					recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
					break;
				case 1:
					offscreenSubtreeWasHidden || (safelyDetachRef(deletedFiber, nearestMountedAncestor), prevHostParent = deletedFiber.stateNode, "function" === typeof prevHostParent.componentWillUnmount && safelyCallComponentWillUnmount(deletedFiber, nearestMountedAncestor, prevHostParent));
					recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
					break;
				case 21:
					recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
					break;
				case 22:
					offscreenSubtreeWasHidden = (prevHostParent = offscreenSubtreeWasHidden) || null !== deletedFiber.memoizedState;
					recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
					offscreenSubtreeWasHidden = prevHostParent;
					break;
				case 30:
					safelyDetachRef(deletedFiber, nearestMountedAncestor);
					recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
					break;
				case 7:
					offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor);
					recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
					break;
				default: recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
			}
		}
		function commitActivityHydrationCallbacks(finishedRoot, finishedWork) {
			if (null === finishedWork.memoizedState && (finishedRoot = finishedWork.alternate, null !== finishedRoot && (finishedRoot = finishedRoot.memoizedState, null !== finishedRoot))) {
				finishedRoot = finishedRoot.dehydrated;
				try {
					retryIfBlockedOn(finishedRoot);
				} catch (error) {
					captureCommitPhaseError(finishedWork, finishedWork.return, error);
				}
			}
		}
		function commitSuspenseHydrationCallbacks(finishedRoot, finishedWork) {
			if (null === finishedWork.memoizedState && (finishedRoot = finishedWork.alternate, null !== finishedRoot && (finishedRoot = finishedRoot.memoizedState, null !== finishedRoot && (finishedRoot = finishedRoot.dehydrated, null !== finishedRoot)))) try {
				retryIfBlockedOn(finishedRoot);
			} catch (error) {
				captureCommitPhaseError(finishedWork, finishedWork.return, error);
			}
		}
		function getRetryCache(finishedWork) {
			switch (finishedWork.tag) {
				case 31:
				case 13:
				case 19:
					var retryCache = finishedWork.stateNode;
					null === retryCache && (retryCache = finishedWork.stateNode = new PossiblyWeakSet());
					return retryCache;
				case 22: return finishedWork = finishedWork.stateNode, retryCache = finishedWork._retryCache, null === retryCache && (retryCache = finishedWork._retryCache = new PossiblyWeakSet()), retryCache;
				default: throw Error(formatProdErrorMessage(435, finishedWork.tag));
			}
		}
		function attachSuspenseRetryListeners(finishedWork, wakeables) {
			var retryCache = getRetryCache(finishedWork);
			wakeables.forEach(function(wakeable) {
				if (!retryCache.has(wakeable)) {
					retryCache.add(wakeable);
					var retry = resolveRetryWakeable.bind(null, finishedWork, wakeable);
					wakeable.then(retry, retry);
				}
			});
		}
		function recursivelyTraverseMutationEffects(root$jscomp$0, parentFiber, lanes) {
			var deletions = parentFiber.deletions;
			if (null !== deletions) for (var i = 0; i < deletions.length; i++) {
				var childToDelete = deletions[i], root = root$jscomp$0, returnFiber = parentFiber, parent = returnFiber;
				a: for (; null !== parent;) {
					switch (parent.tag) {
						case 27:
							if (isSingletonScope(parent.type)) {
								hostParent = parent.stateNode;
								hostParentIsContainer = !1;
								break a;
							}
							break;
						case 5:
							hostParent = parent.stateNode;
							hostParentIsContainer = !1;
							break a;
						case 3:
						case 4:
							hostParent = parent.stateNode.containerInfo;
							hostParentIsContainer = !0;
							break a;
					}
					parent = parent.return;
				}
				if (null === hostParent) throw Error(formatProdErrorMessage(160));
				commitDeletionEffectsOnFiber(root, returnFiber, childToDelete);
				hostParent = null;
				hostParentIsContainer = !1;
				root = childToDelete.alternate;
				null !== root && (root.return = null);
				childToDelete.return = null;
			}
			if (parentFiber.subtreeFlags & 13886) for (parentFiber = parentFiber.child; null !== parentFiber;) commitMutationEffectsOnFiber(parentFiber, root$jscomp$0, lanes), parentFiber = parentFiber.sibling;
		}
		var currentHoistableRoot = null;
		function commitMutationEffectsOnFiber(finishedWork, root, lanes) {
			var current = finishedWork.alternate, flags = finishedWork.flags;
			switch (finishedWork.tag) {
				case 0:
				case 11:
				case 14:
				case 15:
					if (flags & 4 && (current = finishedWork.updateQueue, current = null !== current ? current.events : null, null !== current)) for (var ii = 0; ii < current.length; ii++) {
						var _eventPayloads$ii2 = current[ii];
						_eventPayloads$ii2.ref.impl = _eventPayloads$ii2.nextImpl;
					}
					recursivelyTraverseMutationEffects(root, finishedWork, lanes);
					commitReconciliationEffects(finishedWork);
					flags & 4 && (commitHookEffectListUnmount(3, finishedWork, finishedWork.return), commitHookEffectListMount(3, finishedWork), commitHookEffectListUnmount(5, finishedWork, finishedWork.return));
					break;
				case 1:
					recursivelyTraverseMutationEffects(root, finishedWork, lanes);
					commitReconciliationEffects(finishedWork);
					flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
					flags & 64 && offscreenSubtreeIsHidden && (finishedWork = finishedWork.updateQueue, null !== finishedWork && (root = finishedWork.callbacks, null !== root && (lanes = finishedWork.shared.hiddenCallbacks, finishedWork.shared.hiddenCallbacks = null === lanes ? root : lanes.concat(root))));
					break;
				case 26:
					ii = currentHoistableRoot;
					recursivelyTraverseMutationEffects(root, finishedWork, lanes);
					commitReconciliationEffects(finishedWork);
					flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
					if (flags & 4) if (flags = null !== current ? current.memoizedState : null, lanes = finishedWork.memoizedState, null === current) if (null === lanes) if (null === finishedWork.stateNode) if (offscreenSubtreeIsHidden) finishedWork.stateNode = createHoistableInstance(finishedWork.type, finishedWork.memoizedProps, root.containerInfo, finishedWork);
					else {
						a: {
							root = finishedWork.type;
							lanes = finishedWork.memoizedProps;
							flags = ii.ownerDocument || ii;
							b: switch (root) {
								case "title":
									current = flags.getElementsByTagName("title")[0];
									if (!current || current[internalHoistableMarker] || current[internalInstanceKey] || "http://www.w3.org/2000/svg" === current.namespaceURI || current.hasAttribute("itemprop")) current = flags.createElement(root), flags.head.insertBefore(current, flags.querySelector("head > title"));
									setInitialProperties(current, root, lanes);
									current[internalInstanceKey] = finishedWork;
									markNodeAsHoistable(current);
									root = current;
									break a;
								case "link":
									if (ii = getHydratableHoistableCache("link", "href", flags).get(root + (lanes.href || ""))) {
										for (_eventPayloads$ii2 = 0; _eventPayloads$ii2 < ii.length; _eventPayloads$ii2++) if (current = ii[_eventPayloads$ii2], current.getAttribute("href") === (null == lanes.href || "" === lanes.href ? null : lanes.href) && current.getAttribute("rel") === (null == lanes.rel ? null : lanes.rel) && current.getAttribute("title") === (null == lanes.title ? null : lanes.title) && current.getAttribute("crossorigin") === (null == lanes.crossOrigin ? null : lanes.crossOrigin)) {
											ii.splice(_eventPayloads$ii2, 1);
											break b;
										}
									}
									current = flags.createElement(root);
									setInitialProperties(current, root, lanes);
									flags.head.appendChild(current);
									break;
								case "meta":
									if (ii = getHydratableHoistableCache("meta", "content", flags).get(root + (lanes.content || ""))) {
										for (_eventPayloads$ii2 = 0; _eventPayloads$ii2 < ii.length; _eventPayloads$ii2++) if (current = ii[_eventPayloads$ii2], current.getAttribute("content") === (null == lanes.content ? null : "" + lanes.content) && current.getAttribute("name") === (null == lanes.name ? null : lanes.name) && current.getAttribute("property") === (null == lanes.property ? null : lanes.property) && current.getAttribute("http-equiv") === (null == lanes.httpEquiv ? null : lanes.httpEquiv) && current.getAttribute("charset") === (null == lanes.charSet ? null : lanes.charSet)) {
											ii.splice(_eventPayloads$ii2, 1);
											break b;
										}
									}
									current = flags.createElement(root);
									setInitialProperties(current, root, lanes);
									flags.head.appendChild(current);
									break;
								default: throw Error(formatProdErrorMessage(468, root));
							}
							current[internalInstanceKey] = finishedWork;
							markNodeAsHoistable(current);
							root = current;
						}
						finishedWork.stateNode = root;
					}
					else offscreenSubtreeIsHidden || mountHoistable(ii, finishedWork.type, finishedWork.stateNode);
					else finishedWork.stateNode = acquireResource(ii, lanes, finishedWork.memoizedProps);
					else flags !== lanes ? (null === flags ? (root = current.stateNode, null === root || offscreenSubtreeWasHidden || root.parentNode.removeChild(root)) : flags.count--, null === lanes ? offscreenSubtreeIsHidden || mountHoistable(ii, finishedWork.type, finishedWork.stateNode) : acquireResource(ii, lanes, finishedWork.memoizedProps)) : null === lanes && null !== finishedWork.stateNode && commitHostUpdate(finishedWork, finishedWork.memoizedProps, current.memoizedProps);
					break;
				case 27:
					recursivelyTraverseMutationEffects(root, finishedWork, lanes);
					commitReconciliationEffects(finishedWork);
					flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
					null !== current && flags & 4 && commitHostUpdate(finishedWork, finishedWork.memoizedProps, current.memoizedProps);
					break;
				case 5:
					ii = offscreenDirectParentIsHidden;
					offscreenDirectParentIsHidden = !1;
					recursivelyTraverseMutationEffects(root, finishedWork, lanes);
					offscreenDirectParentIsHidden = ii;
					commitReconciliationEffects(finishedWork);
					flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
					if (finishedWork.flags & 32) {
						root = finishedWork.stateNode;
						try {
							setTextContent(root, ""), viewTransitionMutationContext = !0;
						} catch (error) {
							captureCommitPhaseError(finishedWork, finishedWork.return, error);
						}
					}
					flags & 4 && null != finishedWork.stateNode && (root = finishedWork.memoizedProps, commitHostUpdate(finishedWork, root, null !== current ? current.memoizedProps : root));
					flags & 1024 && (needsFormReset = !0);
					break;
				case 6:
					recursivelyTraverseMutationEffects(root, finishedWork, lanes);
					commitReconciliationEffects(finishedWork);
					if (flags & 4) {
						if (null === finishedWork.stateNode) throw Error(formatProdErrorMessage(162));
						root = finishedWork.memoizedProps;
						lanes = finishedWork.stateNode;
						try {
							lanes.nodeValue = root, viewTransitionMutationContext = !0;
						} catch (error) {
							captureCommitPhaseError(finishedWork, finishedWork.return, error);
						}
					}
					break;
				case 3:
					viewTransitionMutationContext = !1;
					tagCaches = null;
					ii = currentHoistableRoot;
					currentHoistableRoot = getHoistableRoot(root.containerInfo);
					recursivelyTraverseMutationEffects(root, finishedWork, lanes);
					currentHoistableRoot = ii;
					commitReconciliationEffects(finishedWork);
					if (flags & 4 && null !== current && current.memoizedState.isDehydrated) try {
						retryIfBlockedOn(root.containerInfo);
					} catch (error) {
						captureCommitPhaseError(finishedWork, finishedWork.return, error);
					}
					needsFormReset && (needsFormReset = !1, recursivelyResetForms(finishedWork));
					viewTransitionMutationContext = !1;
					break;
				case 4:
					flags = offscreenDirectParentIsHidden;
					offscreenDirectParentIsHidden = offscreenSubtreeIsHidden;
					current = pushMutationContext();
					ii = currentHoistableRoot;
					currentHoistableRoot = getHoistableRoot(finishedWork.stateNode.containerInfo);
					recursivelyTraverseMutationEffects(root, finishedWork, lanes);
					commitReconciliationEffects(finishedWork);
					currentHoistableRoot = ii;
					viewTransitionMutationContext && inUpdateViewTransition && (rootViewTransitionAffected = !0);
					viewTransitionMutationContext = current;
					offscreenDirectParentIsHidden = flags;
					break;
				case 12:
					recursivelyTraverseMutationEffects(root, finishedWork, lanes);
					commitReconciliationEffects(finishedWork);
					break;
				case 31:
					recursivelyTraverseMutationEffects(root, finishedWork, lanes);
					commitReconciliationEffects(finishedWork);
					flags & 4 && (root = finishedWork.updateQueue, null !== root && (finishedWork.updateQueue = null, attachSuspenseRetryListeners(finishedWork, root)));
					break;
				case 13:
					recursivelyTraverseMutationEffects(root, finishedWork, lanes);
					commitReconciliationEffects(finishedWork);
					finishedWork.child.flags & 8192 && null !== finishedWork.memoizedState !== (null !== current && null !== current.memoizedState) && (globalMostRecentFallbackTime = now());
					flags & 4 && (root = finishedWork.updateQueue, null !== root && (finishedWork.updateQueue = null, attachSuspenseRetryListeners(finishedWork, root)));
					break;
				case 22:
					ii = null !== finishedWork.memoizedState;
					_eventPayloads$ii2 = null !== current && null !== current.memoizedState;
					var prevOffscreenSubtreeIsHidden = offscreenSubtreeIsHidden, prevOffscreenSubtreeWasHidden = offscreenSubtreeWasHidden, prevOffscreenDirectParentIsHidden$166 = offscreenDirectParentIsHidden;
					offscreenSubtreeIsHidden = prevOffscreenSubtreeIsHidden || ii;
					offscreenDirectParentIsHidden = prevOffscreenDirectParentIsHidden$166 || ii;
					offscreenSubtreeWasHidden = prevOffscreenSubtreeWasHidden || _eventPayloads$ii2;
					recursivelyTraverseMutationEffects(root, finishedWork, lanes);
					offscreenSubtreeWasHidden = prevOffscreenSubtreeWasHidden;
					offscreenDirectParentIsHidden = prevOffscreenDirectParentIsHidden$166;
					offscreenSubtreeIsHidden = prevOffscreenSubtreeIsHidden;
					commitReconciliationEffects(finishedWork);
					flags & 8192 && (root = finishedWork.stateNode, root._visibility = ii ? root._visibility & -2 : root._visibility | 1, !ii || null === current || _eventPayloads$ii2 || offscreenSubtreeIsHidden || offscreenSubtreeWasHidden || (root = _eventPayloads$ii2 || offscreenSubtreeWasHidden, lanes = offscreenSubtreeIsHidden, current = offscreenSubtreeWasHidden, offscreenSubtreeIsHidden = ii || offscreenSubtreeIsHidden, offscreenSubtreeWasHidden = root, recursivelyTraverseDisappearLayoutEffects(finishedWork, 2), offscreenSubtreeIsHidden = lanes, offscreenSubtreeWasHidden = current), !ii && offscreenDirectParentIsHidden || hideOrUnhideAllChildren(finishedWork, ii));
					flags & 4 && (root = finishedWork.updateQueue, null !== root && (lanes = root.retryQueue, null !== lanes && (root.retryQueue = null, attachSuspenseRetryListeners(finishedWork, lanes))));
					break;
				case 19:
					recursivelyTraverseMutationEffects(root, finishedWork, lanes);
					commitReconciliationEffects(finishedWork);
					flags & 4 && (root = finishedWork.updateQueue, null !== root && (finishedWork.updateQueue = null, attachSuspenseRetryListeners(finishedWork, root)));
					break;
				case 30:
					flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
					flags = pushMutationContext();
					ii = inUpdateViewTransition;
					_eventPayloads$ii2 = (lanes & 335544064) === lanes;
					prevOffscreenSubtreeIsHidden = finishedWork.memoizedProps;
					inUpdateViewTransition = _eventPayloads$ii2 && "none" !== getViewTransitionClassName(prevOffscreenSubtreeIsHidden.default, prevOffscreenSubtreeIsHidden.update);
					recursivelyTraverseMutationEffects(root, finishedWork, lanes);
					commitReconciliationEffects(finishedWork);
					_eventPayloads$ii2 && null !== current && viewTransitionMutationContext && (finishedWork.flags |= 4);
					inUpdateViewTransition = ii;
					viewTransitionMutationContext = flags;
					break;
				case 21: break;
				case 7: flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return)), current && null !== current.stateNode && (current.stateNode._fragmentFiber = finishedWork);
				default: recursivelyTraverseMutationEffects(root, finishedWork, lanes), commitReconciliationEffects(finishedWork);
			}
		}
		function commitReconciliationEffects(finishedWork) {
			var flags = finishedWork.flags;
			if (flags & 2) {
				try {
					for (var hostParentFiber, parentFiber = finishedWork.return; null !== parentFiber;) {
						if (isHostParent(parentFiber)) {
							hostParentFiber = parentFiber;
							break;
						}
						parentFiber = parentFiber.return;
					}
					parentFiber = null;
					for (var parent = finishedWork.return; null !== parent;) {
						if (isFragmentInstanceParent(parent)) {
							var fragmentInstance = parent.stateNode;
							null === parentFiber ? parentFiber = [fragmentInstance] : parentFiber.push(fragmentInstance);
						}
						if (isFragmentInstanceHostBoundary(parent)) break;
						parent = parent.return;
					}
					var JSCompiler_inline_result = parentFiber;
					if (null == hostParentFiber) throw Error(formatProdErrorMessage(160));
					switch (hostParentFiber.tag) {
						case 27:
							var parent$jscomp$0 = hostParentFiber.stateNode;
							insertOrAppendPlacementNode(finishedWork, getHostSibling(finishedWork), parent$jscomp$0, JSCompiler_inline_result);
							break;
						case 5:
							var parent$149 = hostParentFiber.stateNode;
							hostParentFiber.flags & 32 && (setTextContent(parent$149, ""), hostParentFiber.flags &= -33);
							insertOrAppendPlacementNode(finishedWork, getHostSibling(finishedWork), parent$149, JSCompiler_inline_result);
							break;
						case 3:
						case 4:
							var parent$151 = hostParentFiber.stateNode.containerInfo;
							insertOrAppendPlacementNodeIntoContainer(finishedWork, getHostSibling(finishedWork), parent$151, JSCompiler_inline_result);
							break;
						default: throw Error(formatProdErrorMessage(161));
					}
				} catch (error) {
					captureCommitPhaseError(finishedWork, finishedWork.return, error);
				}
				finishedWork.flags &= -3;
			}
			flags & 4096 && (finishedWork.flags &= -4097);
		}
		function recursivelyResetForms(parentFiber) {
			if (parentFiber.subtreeFlags & 1024) for (parentFiber = parentFiber.child; null !== parentFiber;) {
				var fiber = parentFiber;
				recursivelyResetForms(fiber);
				5 === fiber.tag && fiber.flags & 1024 && (fiber = fiber.stateNode, _enabled = !0, fiber.reset(), _enabled = !1);
				parentFiber = parentFiber.sibling;
			}
		}
		function recursivelyTraverseAfterMutationEffects(root, parentFiber) {
			if (parentFiber.subtreeFlags & 9270) for (parentFiber = parentFiber.child; null !== parentFiber;) commitAfterMutationEffectsOnFiber(parentFiber, root), parentFiber = parentFiber.sibling;
			else measureNestedViewTransitions(parentFiber, !1);
		}
		function commitAfterMutationEffectsOnFiber(finishedWork, root) {
			var current = finishedWork.alternate;
			if (null === current) commitEnterViewTransitions(finishedWork, !1);
			else switch (finishedWork.tag) {
				case 3:
					rootViewTransitionNameCanceled = viewTransitionContextChanged = !1;
					pushViewTransitionCancelableScope();
					recursivelyTraverseAfterMutationEffects(root, finishedWork);
					if (!viewTransitionContextChanged && !rootViewTransitionAffected) {
						finishedWork = viewTransitionCancelableChildren;
						if (null !== finishedWork) for (var i = 0; i < finishedWork.length; i += 3) {
							current = finishedWork[i];
							var oldName = finishedWork[i + 1];
							restoreViewTransitionName(current, finishedWork[i + 2]);
							current = current.ownerDocument.documentElement;
							null !== current && current.animate({
								opacity: [0, 0],
								pointerEvents: ["none", "none"]
							}, {
								duration: 0,
								fill: "forwards",
								pseudoElement: "::view-transition-group(" + oldName + ")"
							});
						}
						finishedWork = root.containerInfo;
						finishedWork = 9 === finishedWork.nodeType ? finishedWork.documentElement : finishedWork.ownerDocument.documentElement;
						null !== finishedWork && "" === finishedWork.style.viewTransitionName && (finishedWork.style.viewTransitionName = "none", finishedWork.animate({
							opacity: [0, 0],
							pointerEvents: ["none", "none"]
						}, {
							duration: 0,
							fill: "forwards",
							pseudoElement: "::view-transition-group(root)"
						}), finishedWork.animate({
							width: [0, 0],
							height: [0, 0]
						}, {
							duration: 0,
							fill: "forwards",
							pseudoElement: "::view-transition"
						}));
						rootViewTransitionNameCanceled = !0;
					}
					viewTransitionCancelableChildren = null;
					break;
				case 5:
					recursivelyTraverseAfterMutationEffects(root, finishedWork);
					break;
				case 4:
					i = viewTransitionContextChanged;
					viewTransitionContextChanged = !1;
					recursivelyTraverseAfterMutationEffects(root, finishedWork);
					viewTransitionContextChanged && (rootViewTransitionAffected = !0);
					viewTransitionContextChanged = i;
					break;
				case 22:
					null === finishedWork.memoizedState && (null !== current.memoizedState ? commitEnterViewTransitions(finishedWork, !1) : recursivelyTraverseAfterMutationEffects(root, finishedWork));
					break;
				case 30:
					i = viewTransitionContextChanged;
					oldName = pushViewTransitionCancelableScope();
					viewTransitionContextChanged = !1;
					recursivelyTraverseAfterMutationEffects(root, finishedWork);
					viewTransitionContextChanged && (finishedWork.flags |= 4);
					var props = finishedWork.memoizedProps, state = finishedWork.stateNode;
					root = getViewTransitionName(props, state);
					state = getViewTransitionName(current.memoizedProps, state);
					var className = getViewTransitionClassName(props.default, props.update);
					"none" === className ? root = !1 : (props = current.memoizedState, current.memoizedState = null, current = finishedWork.child, viewTransitionHostInstanceIdx = 0, root = measureViewTransitionHostInstancesRecursive(finishedWork, current, root, state, className, props, !0), viewTransitionHostInstanceIdx !== (null === props ? 0 : props.length) && (finishedWork.flags |= 32));
					0 !== (finishedWork.flags & 4) && root ? (scheduleViewTransitionEvent(finishedWork, finishedWork.memoizedProps.onUpdate), viewTransitionCancelableChildren = oldName) : null !== oldName && (oldName.push.apply(oldName, viewTransitionCancelableChildren), viewTransitionCancelableChildren = oldName);
					viewTransitionContextChanged = 0 !== (finishedWork.flags & 32) ? !0 : i;
					break;
				default: recursivelyTraverseAfterMutationEffects(root, finishedWork);
			}
		}
		function recursivelyTraverseLayoutEffects(root, parentFiber) {
			if (parentFiber.subtreeFlags & 8772) for (parentFiber = parentFiber.child; null !== parentFiber;) commitLayoutEffectOnFiber(root, parentFiber.alternate, parentFiber), parentFiber = parentFiber.sibling;
		}
		function recursivelyTraverseDisappearLayoutEffects(parentFiber, layoutEffectTraversalFlags$jscomp$0) {
			for (parentFiber = parentFiber.child; null !== parentFiber;) {
				var finishedWork = parentFiber, layoutEffectTraversalFlags = layoutEffectTraversalFlags$jscomp$0;
				switch (finishedWork.tag) {
					case 0:
					case 11:
					case 14:
					case 15:
						commitHookEffectListUnmount(4, finishedWork, finishedWork.return);
						recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
						break;
					case 1:
						safelyDetachRef(finishedWork, finishedWork.return);
						var instance = finishedWork.stateNode;
						"function" === typeof instance.componentWillUnmount && safelyCallComponentWillUnmount(finishedWork, finishedWork.return, instance);
						recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
						break;
					case 27: 0 !== (layoutEffectTraversalFlags & 2) && releaseSingletonInstance(finishedWork.stateNode, finishedWork.type, finishedWork.memoizedProps);
					case 5:
						safelyDetachRef(finishedWork, finishedWork.return);
						5 !== finishedWork.tag && 27 !== finishedWork.tag || commitFragmentInstanceDeletionEffects(finishedWork);
						recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
						break;
					case 6:
						commitFragmentInstanceDeletionEffects(finishedWork);
						break;
					case 26:
						safelyDetachRef(finishedWork, finishedWork.return);
						instance = finishedWork.stateNode;
						null !== finishedWork.memoizedState || null === instance || offscreenSubtreeWasHidden || instance.parentNode.removeChild(instance);
						recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
						break;
					case 22:
						null === finishedWork.memoizedState && recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
						break;
					case 30:
						safelyDetachRef(finishedWork, finishedWork.return);
						recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
						break;
					case 7: safelyDetachRef(finishedWork, finishedWork.return);
					default: recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
				}
				parentFiber = parentFiber.sibling;
			}
		}
		function recursivelyTraverseReappearLayoutEffects(finishedRoot$jscomp$0, parentFiber, layoutEffectTraversalFlags) {
			layoutEffectTraversalFlags = 0 !== (parentFiber.subtreeFlags & 8772) ? layoutEffectTraversalFlags : layoutEffectTraversalFlags & -2;
			for (parentFiber = parentFiber.child; null !== parentFiber;) {
				var current = parentFiber.alternate, finishedRoot = finishedRoot$jscomp$0, finishedWork = parentFiber, flags = finishedWork.flags, includeWorkInProgressEffects = 0 !== (layoutEffectTraversalFlags & 1);
				switch (finishedWork.tag) {
					case 0:
					case 11:
					case 15:
						recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
						commitHookEffectListMount(4, finishedWork);
						break;
					case 1:
						recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
						current = finishedWork;
						finishedRoot = current.stateNode;
						if ("function" === typeof finishedRoot.componentDidMount) try {
							finishedRoot.componentDidMount();
						} catch (error) {
							captureCommitPhaseError(current, current.return, error);
						}
						current = finishedWork;
						finishedRoot = current.updateQueue;
						if (null !== finishedRoot) {
							var instance = current.stateNode;
							try {
								var hiddenCallbacks = finishedRoot.shared.hiddenCallbacks;
								if (null !== hiddenCallbacks) for (finishedRoot.shared.hiddenCallbacks = null, finishedRoot = 0; finishedRoot < hiddenCallbacks.length; finishedRoot++) callCallback(hiddenCallbacks[finishedRoot], instance);
							} catch (error) {
								captureCommitPhaseError(current, current.return, error);
							}
						}
						includeWorkInProgressEffects && flags & 64 && commitClassCallbacks(finishedWork);
						safelyAttachRef(finishedWork, finishedWork.return);
						break;
					case 27: 0 !== (layoutEffectTraversalFlags & 2) && commitHostSingletonAcquisition(finishedWork);
					case 5:
						5 !== finishedWork.tag && 27 !== finishedWork.tag || commitFragmentInstanceInsertionEffects(finishedWork);
						recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
						includeWorkInProgressEffects && null === current && flags & 4 && commitHostMount(finishedWork);
						safelyAttachRef(finishedWork, finishedWork.return);
						break;
					case 6:
						commitFragmentInstanceInsertionEffects(finishedWork);
						break;
					case 26:
						instance = finishedWork.stateNode;
						null !== finishedWork.memoizedState || null === instance || offscreenSubtreeIsHidden || mountHoistable(getHoistableRoot(instance.ownerDocument), finishedWork.type, instance);
						recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
						includeWorkInProgressEffects && null === current && flags & 4 && commitHostMount(finishedWork);
						safelyAttachRef(finishedWork, finishedWork.return);
						break;
					case 12:
						recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
						break;
					case 31:
						recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
						includeWorkInProgressEffects && flags & 4 && commitActivityHydrationCallbacks(finishedRoot, finishedWork);
						break;
					case 13:
						recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
						includeWorkInProgressEffects && flags & 4 && commitSuspenseHydrationCallbacks(finishedRoot, finishedWork);
						break;
					case 22:
						null === finishedWork.memoizedState && recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
						safelyAttachRef(finishedWork, finishedWork.return);
						break;
					case 30:
						recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
						safelyAttachRef(finishedWork, finishedWork.return);
						break;
					case 7: safelyAttachRef(finishedWork, finishedWork.return);
					default: recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
				}
				parentFiber = parentFiber.sibling;
			}
		}
		function commitOffscreenPassiveMountEffects(current, finishedWork) {
			var previousCache = null;
			null !== current && null !== current.memoizedState && null !== current.memoizedState.cachePool && (previousCache = current.memoizedState.cachePool.pool);
			current = null;
			null !== finishedWork.memoizedState && null !== finishedWork.memoizedState.cachePool && (current = finishedWork.memoizedState.cachePool.pool);
			current !== previousCache && (null != current && current.refCount++, null != previousCache && releaseCache(previousCache));
		}
		function commitCachePassiveMountEffect(current, finishedWork) {
			current = null;
			null !== finishedWork.alternate && (current = finishedWork.alternate.memoizedState.cache);
			finishedWork = finishedWork.memoizedState.cache;
			finishedWork !== current && (finishedWork.refCount++, null != current && releaseCache(current));
		}
		function recursivelyTraversePassiveMountEffects(root, parentFiber, committedLanes, committedTransitions) {
			var isViewTransitionEligible = (committedLanes & 335544064) === committedLanes;
			if (parentFiber.subtreeFlags & (isViewTransitionEligible ? 10262 : 10256)) for (parentFiber = parentFiber.child; null !== parentFiber;) commitPassiveMountOnFiber(root, parentFiber, committedLanes, committedTransitions), parentFiber = parentFiber.sibling;
			else isViewTransitionEligible && restoreNestedViewTransitions(parentFiber);
		}
		function commitPassiveMountOnFiber(finishedRoot, finishedWork, committedLanes, committedTransitions) {
			var isViewTransitionEligible = (committedLanes & 335544064) === committedLanes;
			isViewTransitionEligible && null === finishedWork.alternate && null !== finishedWork.return && null !== finishedWork.return.alternate && restoreEnterOrExitViewTransitions(finishedWork);
			var flags = finishedWork.flags;
			switch (finishedWork.tag) {
				case 0:
				case 11:
				case 15:
					recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
					flags & 2048 && commitHookEffectListMount(9, finishedWork);
					break;
				case 1:
					recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
					break;
				case 3:
					recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
					isViewTransitionEligible && rootViewTransitionNameCanceled && (finishedRoot = finishedRoot.containerInfo, finishedRoot = 9 === finishedRoot.nodeType ? finishedRoot.body : "HTML" === finishedRoot.nodeName ? finishedRoot.ownerDocument.body : finishedRoot, "root" === finishedRoot.style.viewTransitionName && (finishedRoot.style.viewTransitionName = ""), finishedRoot = finishedRoot.ownerDocument.documentElement, null !== finishedRoot && "none" === finishedRoot.style.viewTransitionName && (finishedRoot.style.viewTransitionName = ""));
					flags & 2048 && (flags = null, null !== finishedWork.alternate && (flags = finishedWork.alternate.memoizedState.cache), finishedWork = finishedWork.memoizedState.cache, finishedWork !== flags && (finishedWork.refCount++, null != flags && releaseCache(flags)));
					break;
				case 12:
					if (flags & 2048) {
						recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
						flags = finishedWork.stateNode;
						try {
							var _finishedWork$memoize2 = finishedWork.memoizedProps, id = _finishedWork$memoize2.id, onPostCommit = _finishedWork$memoize2.onPostCommit;
							"function" === typeof onPostCommit && onPostCommit(id, null === finishedWork.alternate ? "mount" : "update", flags.passiveEffectDuration, -0);
						} catch (error) {
							captureCommitPhaseError(finishedWork, finishedWork.return, error);
						}
					} else recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
					break;
				case 31:
					recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
					break;
				case 13:
					recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
					break;
				case 23: break;
				case 22:
					_finishedWork$memoize2 = finishedWork.stateNode;
					id = finishedWork.alternate;
					null !== finishedWork.memoizedState ? (isViewTransitionEligible && null !== id && null === id.memoizedState && restoreEnterOrExitViewTransitions(id), _finishedWork$memoize2._visibility & 2 ? recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions) : recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork)) : (isViewTransitionEligible && null !== id && null !== id.memoizedState && restoreEnterOrExitViewTransitions(finishedWork), _finishedWork$memoize2._visibility & 2 ? recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions) : (_finishedWork$memoize2._visibility |= 2, recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, 0 !== (finishedWork.subtreeFlags & 10256) || !1)));
					flags & 2048 && commitOffscreenPassiveMountEffects(id, finishedWork);
					break;
				case 24:
					recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
					flags & 2048 && commitCachePassiveMountEffect(finishedWork.alternate, finishedWork);
					break;
				case 30:
					isViewTransitionEligible && (flags = finishedWork.alternate, null !== flags && (restoreViewTransitionOnHostInstances(flags.child, !0), restoreViewTransitionOnHostInstances(finishedWork.child, !0)));
					recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
					break;
				default: recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
			}
		}
		function recursivelyTraverseReconnectPassiveEffects(finishedRoot$jscomp$0, parentFiber, committedLanes$jscomp$0, committedTransitions$jscomp$0, includeWorkInProgressEffects) {
			includeWorkInProgressEffects = includeWorkInProgressEffects && (0 !== (parentFiber.subtreeFlags & 10256) || !1);
			for (parentFiber = parentFiber.child; null !== parentFiber;) {
				var finishedRoot = finishedRoot$jscomp$0, finishedWork = parentFiber, committedLanes = committedLanes$jscomp$0, committedTransitions = committedTransitions$jscomp$0, flags = finishedWork.flags;
				switch (finishedWork.tag) {
					case 0:
					case 11:
					case 15:
						recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects);
						commitHookEffectListMount(8, finishedWork);
						break;
					case 23: break;
					case 22:
						var instance = finishedWork.stateNode;
						null !== finishedWork.memoizedState ? instance._visibility & 2 ? recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects) : recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork) : (instance._visibility |= 2, recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects));
						includeWorkInProgressEffects && flags & 2048 && commitOffscreenPassiveMountEffects(finishedWork.alternate, finishedWork);
						break;
					case 24:
						recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects);
						includeWorkInProgressEffects && flags & 2048 && commitCachePassiveMountEffect(finishedWork.alternate, finishedWork);
						break;
					default: recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects);
				}
				parentFiber = parentFiber.sibling;
			}
		}
		function recursivelyTraverseAtomicPassiveEffects(finishedRoot$jscomp$0, parentFiber) {
			if (parentFiber.subtreeFlags & 10256) for (parentFiber = parentFiber.child; null !== parentFiber;) {
				var finishedRoot = finishedRoot$jscomp$0, finishedWork = parentFiber, flags = finishedWork.flags;
				switch (finishedWork.tag) {
					case 22:
						recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork);
						flags & 2048 && commitOffscreenPassiveMountEffects(finishedWork.alternate, finishedWork);
						break;
					case 24:
						recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork);
						flags & 2048 && commitCachePassiveMountEffect(finishedWork.alternate, finishedWork);
						break;
					default: recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork);
				}
				parentFiber = parentFiber.sibling;
			}
		}
		var suspenseyCommitFlag = 8192;
		function recursivelyAccumulateSuspenseyCommit(parentFiber, committedLanes, suspendedState) {
			if (parentFiber.subtreeFlags & suspenseyCommitFlag) for (parentFiber = parentFiber.child; null !== parentFiber;) accumulateSuspenseyCommitOnFiber(parentFiber, committedLanes, suspendedState), parentFiber = parentFiber.sibling;
		}
		function accumulateSuspenseyCommitOnFiber(fiber, committedLanes, suspendedState) {
			switch (fiber.tag) {
				case 26:
					recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
					fiber.flags & suspenseyCommitFlag && (null !== fiber.memoizedState ? suspendResource(suspendedState, currentHoistableRoot, fiber.memoizedState, fiber.memoizedProps) : (fiber = fiber.stateNode, (committedLanes & 335544128) === committedLanes && suspendInstance(suspendedState, fiber)));
					break;
				case 5:
					recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
					fiber.flags & suspenseyCommitFlag && (fiber = fiber.stateNode, (committedLanes & 335544128) === committedLanes && suspendInstance(suspendedState, fiber));
					break;
				case 3:
				case 4:
					var previousHoistableRoot = currentHoistableRoot;
					currentHoistableRoot = getHoistableRoot(fiber.stateNode.containerInfo);
					recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
					currentHoistableRoot = previousHoistableRoot;
					break;
				case 22:
					null === fiber.memoizedState && (previousHoistableRoot = fiber.alternate, null !== previousHoistableRoot && null !== previousHoistableRoot.memoizedState ? (previousHoistableRoot = suspenseyCommitFlag, suspenseyCommitFlag = 16777216, recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState), suspenseyCommitFlag = previousHoistableRoot) : recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState));
					break;
				case 30:
					if (0 !== (fiber.flags & suspenseyCommitFlag) && (previousHoistableRoot = fiber.memoizedProps.name, null != previousHoistableRoot && "auto" !== previousHoistableRoot)) {
						var state = fiber.stateNode;
						state.paired = null;
						null === appearingViewTransitions && (appearingViewTransitions = new Map());
						appearingViewTransitions.set(previousHoistableRoot, state);
					}
					recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
					break;
				default: recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
			}
		}
		function detachAlternateSiblings(parentFiber) {
			var previousFiber = parentFiber.alternate;
			if (null !== previousFiber && (parentFiber = previousFiber.child, null !== parentFiber)) {
				previousFiber.child = null;
				do
					previousFiber = parentFiber.sibling, parentFiber.sibling = null, parentFiber = previousFiber;
				while (null !== parentFiber);
			}
		}
		function recursivelyTraversePassiveUnmountEffects(parentFiber) {
			var deletions = parentFiber.deletions;
			if (0 !== (parentFiber.flags & 16)) {
				if (null !== deletions) for (var i = 0; i < deletions.length; i++) {
					var childToDelete = deletions[i];
					nextEffect = childToDelete;
					commitPassiveUnmountEffectsInsideOfDeletedTree_begin(childToDelete, parentFiber);
				}
				detachAlternateSiblings(parentFiber);
			}
			if (parentFiber.subtreeFlags & 10256) for (parentFiber = parentFiber.child; null !== parentFiber;) commitPassiveUnmountOnFiber(parentFiber), parentFiber = parentFiber.sibling;
		}
		function commitPassiveUnmountOnFiber(finishedWork) {
			switch (finishedWork.tag) {
				case 0:
				case 11:
				case 15:
					recursivelyTraversePassiveUnmountEffects(finishedWork);
					finishedWork.flags & 2048 && commitHookEffectListUnmount(9, finishedWork, finishedWork.return);
					break;
				case 3:
					recursivelyTraversePassiveUnmountEffects(finishedWork);
					break;
				case 12:
					recursivelyTraversePassiveUnmountEffects(finishedWork);
					break;
				case 22:
					var instance = finishedWork.stateNode;
					null !== finishedWork.memoizedState && instance._visibility & 2 && (null === finishedWork.return || 13 !== finishedWork.return.tag) ? (instance._visibility &= -3, recursivelyTraverseDisconnectPassiveEffects(finishedWork)) : recursivelyTraversePassiveUnmountEffects(finishedWork);
					break;
				default: recursivelyTraversePassiveUnmountEffects(finishedWork);
			}
		}
		function recursivelyTraverseDisconnectPassiveEffects(parentFiber) {
			var deletions = parentFiber.deletions;
			if (0 !== (parentFiber.flags & 16)) {
				if (null !== deletions) for (var i = 0; i < deletions.length; i++) {
					var childToDelete = deletions[i];
					nextEffect = childToDelete;
					commitPassiveUnmountEffectsInsideOfDeletedTree_begin(childToDelete, parentFiber);
				}
				detachAlternateSiblings(parentFiber);
			}
			for (parentFiber = parentFiber.child; null !== parentFiber;) {
				deletions = parentFiber;
				switch (deletions.tag) {
					case 0:
					case 11:
					case 15:
						commitHookEffectListUnmount(8, deletions, deletions.return);
						recursivelyTraverseDisconnectPassiveEffects(deletions);
						break;
					case 22:
						i = deletions.stateNode;
						i._visibility & 2 && (i._visibility &= -3, recursivelyTraverseDisconnectPassiveEffects(deletions));
						break;
					default: recursivelyTraverseDisconnectPassiveEffects(deletions);
				}
				parentFiber = parentFiber.sibling;
			}
		}
		function commitPassiveUnmountEffectsInsideOfDeletedTree_begin(deletedSubtreeRoot, nearestMountedAncestor) {
			for (; null !== nextEffect;) {
				var fiber = nextEffect;
				switch (fiber.tag) {
					case 0:
					case 11:
					case 15:
						commitHookEffectListUnmount(8, fiber, nearestMountedAncestor);
						break;
					case 23:
					case 22:
						if (null !== fiber.memoizedState && null !== fiber.memoizedState.cachePool) {
							var cache = fiber.memoizedState.cachePool.pool;
							null != cache && cache.refCount++;
						}
						break;
					case 24: releaseCache(fiber.memoizedState.cache);
				}
				cache = fiber.child;
				if (null !== cache) cache.return = fiber, nextEffect = cache;
				else a: for (fiber = deletedSubtreeRoot; null !== nextEffect;) {
					cache = nextEffect;
					var sibling = cache.sibling, returnFiber = cache.return;
					detachFiberAfterEffects(cache);
					if (cache === fiber) {
						nextEffect = null;
						break a;
					}
					if (null !== sibling) {
						sibling.return = returnFiber;
						nextEffect = sibling;
						break a;
					}
					nextEffect = returnFiber;
				}
			}
		}
		var DefaultAsyncDispatcher = {
			getCacheForType: function(resourceType) {
				var cache = readContext(CacheContext), cacheForType = cache.data.get(resourceType);
				void 0 === cacheForType && (cacheForType = resourceType(), cache.data.set(resourceType, cacheForType));
				return cacheForType;
			},
			cacheSignal: function() {
				return readContext(CacheContext).controller.signal;
			}
		};
		var PossiblyWeakMap = "function" === typeof WeakMap ? WeakMap : Map;
		var executionContext = 0;
		var workInProgressRoot = null;
		var workInProgress = null;
		var workInProgressRootRenderLanes = 0;
		var workInProgressSuspendedReason = 0;
		var workInProgressThrownValue = null;
		var workInProgressRootDidSkipSuspendedSiblings = !1;
		var workInProgressRootIsPrerendering = !1;
		var workInProgressRootDidAttachPingListener = !1;
		var entangledRenderLanes = 0;
		var workInProgressRootExitStatus = 0;
		var workInProgressRootSkippedLanes = 0;
		var workInProgressRootInterleavedUpdatedLanes = 0;
		var workInProgressRootPingedLanes = 0;
		var workInProgressDeferredLane = 0;
		var workInProgressSuspendedRetryLanes = 0;
		var workInProgressRootConcurrentErrors = null;
		var workInProgressRootRecoverableErrors = null;
		var workInProgressRootDidIncludeRecursiveRenderUpdate = !1;
		var globalMostRecentFallbackTime = 0;
		var globalMostRecentTransitionTime = 0;
		var workInProgressRootRenderTargetTime = Infinity;
		var workInProgressTransitions = null;
		var legacyErrorBoundariesThatAlreadyFailed = null;
		var pendingEffectsStatus = 0;
		var pendingEffectsRoot = null;
		var pendingFinishedWork = null;
		var pendingEffectsLanes = 0;
		var pendingEffectsRemainingLanes = 0;
		var pendingPassiveTransitions = null;
		var pendingRecoverableErrors = null;
		var pendingViewTransition = null;
		var pendingViewTransitionEvents = null;
		var pendingTransitionTypes = null;
		var nestedUpdateCount = 0;
		var rootWithNestedUpdates = null;
		function requestUpdateLane() {
			return 0 !== (executionContext & 2) && 0 !== workInProgressRootRenderLanes ? workInProgressRootRenderLanes & -workInProgressRootRenderLanes : null !== ReactSharedInternals.T ? requestTransitionLane() : resolveUpdatePriority();
		}
		function requestDeferredLane() {
			if (0 === workInProgressDeferredLane) if (0 === (workInProgressRootRenderLanes & 536870912) || isHydrating) {
				var lane = nextTransitionDeferredLane;
				nextTransitionDeferredLane <<= 1;
				0 === (nextTransitionDeferredLane & 3932160) && (nextTransitionDeferredLane = 262144);
				workInProgressDeferredLane = lane;
			} else workInProgressDeferredLane = 536870912;
			lane = suspenseHandlerStackCursor.current;
			null !== lane && (lane.flags |= 32);
			return workInProgressDeferredLane;
		}
		function scheduleViewTransitionEvent(fiber, callback) {
			if (null != callback) {
				var state = fiber.stateNode, instance = state.ref;
				null === instance && (instance = state.ref = createViewTransitionInstance(getViewTransitionName(fiber.memoizedProps, state)));
				null === pendingViewTransitionEvents && (pendingViewTransitionEvents = []);
				pendingViewTransitionEvents.push(callback.bind(null, instance));
			}
		}
		function scheduleUpdateOnFiber(root, fiber, lane) {
			if (root === workInProgressRoot && (2 === workInProgressSuspendedReason || 9 === workInProgressSuspendedReason) || null !== root.cancelPendingCommit) prepareFreshStack(root, 0), markRootSuspended(root, workInProgressRootRenderLanes, workInProgressDeferredLane, !1);
			markRootUpdated$1(root, lane);
			if (0 === (executionContext & 2) || root !== workInProgressRoot) root === workInProgressRoot && (0 === (executionContext & 2) && (workInProgressRootInterleavedUpdatedLanes |= lane), 4 === workInProgressRootExitStatus && markRootSuspended(root, workInProgressRootRenderLanes, workInProgressDeferredLane, !1)), ensureRootIsScheduled(root);
		}
		function performWorkOnRoot(root$jscomp$0, lanes, forceSync) {
			if (0 !== (executionContext & 6)) throw Error(formatProdErrorMessage(327));
			var shouldTimeSlice = !forceSync && 0 === (lanes & 127) && 0 === (lanes & root$jscomp$0.expiredLanes) || checkIfRootIsPrerendering(root$jscomp$0, lanes), exitStatus = shouldTimeSlice ? renderRootConcurrent(root$jscomp$0, lanes) : renderRootSync(root$jscomp$0, lanes, !0), renderWasConcurrent = shouldTimeSlice;
			do {
				if (0 === exitStatus) {
					workInProgressRootIsPrerendering && !shouldTimeSlice && markRootSuspended(root$jscomp$0, lanes, 0, !1);
					break;
				} else {
					forceSync = root$jscomp$0.current.alternate;
					if (renderWasConcurrent && !isRenderConsistentWithExternalStores(forceSync)) {
						exitStatus = renderRootSync(root$jscomp$0, lanes, !1);
						renderWasConcurrent = !1;
						continue;
					}
					if (2 === exitStatus) {
						renderWasConcurrent = lanes;
						if (root$jscomp$0.errorRecoveryDisabledLanes & renderWasConcurrent) var JSCompiler_inline_result = 0;
						else JSCompiler_inline_result = root$jscomp$0.pendingLanes & -536870913, JSCompiler_inline_result = 0 !== JSCompiler_inline_result ? JSCompiler_inline_result : JSCompiler_inline_result & 536870912 ? 536870912 : 0;
						if (0 !== JSCompiler_inline_result) {
							lanes = JSCompiler_inline_result;
							a: {
								var root = root$jscomp$0;
								exitStatus = workInProgressRootConcurrentErrors;
								var wasRootDehydrated = root.current.memoizedState.isDehydrated;
								wasRootDehydrated && (prepareFreshStack(root, JSCompiler_inline_result).flags |= 256);
								JSCompiler_inline_result = renderRootSync(root, JSCompiler_inline_result, !1);
								if (2 !== JSCompiler_inline_result && 6 !== JSCompiler_inline_result) {
									if (workInProgressRootDidAttachPingListener && !wasRootDehydrated) {
										root.errorRecoveryDisabledLanes |= renderWasConcurrent;
										workInProgressRootInterleavedUpdatedLanes |= renderWasConcurrent;
										exitStatus = 4;
										break a;
									}
									renderWasConcurrent = workInProgressRootRecoverableErrors;
									workInProgressRootRecoverableErrors = exitStatus;
									null !== renderWasConcurrent && (null === workInProgressRootRecoverableErrors ? workInProgressRootRecoverableErrors = renderWasConcurrent : workInProgressRootRecoverableErrors.push.apply(workInProgressRootRecoverableErrors, renderWasConcurrent));
								}
								exitStatus = JSCompiler_inline_result;
							}
							renderWasConcurrent = !1;
							if (2 !== exitStatus) continue;
						}
					}
					if (1 === exitStatus) {
						prepareFreshStack(root$jscomp$0, 0);
						markRootSuspended(root$jscomp$0, lanes, 0, !0);
						break;
					}
					a: {
						shouldTimeSlice = root$jscomp$0;
						renderWasConcurrent = exitStatus;
						switch (renderWasConcurrent) {
							case 0:
							case 1: throw Error(formatProdErrorMessage(345));
							case 4: if ((lanes & 4194048) !== lanes && (lanes & 62914560) !== lanes) break;
							case 6:
								markRootSuspended(shouldTimeSlice, lanes, workInProgressDeferredLane, !workInProgressRootDidSkipSuspendedSiblings);
								break a;
							case 2:
								workInProgressRootRecoverableErrors = null;
								break;
							case 3:
							case 5: break;
							default: throw Error(formatProdErrorMessage(329));
						}
						if ((lanes & 62914560) === lanes && (exitStatus = globalMostRecentFallbackTime + 300 - now(), 10 < exitStatus)) {
							markRootSuspended(shouldTimeSlice, lanes, workInProgressDeferredLane, !workInProgressRootDidSkipSuspendedSiblings);
							if (0 !== getNextLanes(shouldTimeSlice, 0, !0)) break a;
							pendingEffectsLanes = lanes;
							shouldTimeSlice.timeoutHandle = scheduleTimeout(completeRootWhenReady.bind(null, shouldTimeSlice, forceSync, workInProgressRootRecoverableErrors, workInProgressTransitions, workInProgressRootDidIncludeRecursiveRenderUpdate, lanes, workInProgressDeferredLane, workInProgressRootInterleavedUpdatedLanes, workInProgressSuspendedRetryLanes, workInProgressRootDidSkipSuspendedSiblings, renderWasConcurrent, "Throttled", -0, 0), exitStatus);
							break a;
						}
						completeRootWhenReady(shouldTimeSlice, forceSync, workInProgressRootRecoverableErrors, workInProgressTransitions, workInProgressRootDidIncludeRecursiveRenderUpdate, lanes, workInProgressDeferredLane, workInProgressRootInterleavedUpdatedLanes, workInProgressSuspendedRetryLanes, workInProgressRootDidSkipSuspendedSiblings, renderWasConcurrent, null, -0, 0);
					}
				}
				break;
			} while (1);
			ensureRootIsScheduled(root$jscomp$0);
		}
		function completeRootWhenReady(root, finishedWork, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, lanes, spawnedLane, updatedLanes, suspendedRetryLanes, didSkipSuspendedSiblings, exitStatus, suspendedCommitReason, completedRenderStartTime, completedRenderEndTime) {
			root.timeoutHandle = -1;
			var subtreeFlags = finishedWork.subtreeFlags, isViewTransitionEligible = (lanes & 335544064) === lanes;
			suspendedCommitReason = null;
			if (isViewTransitionEligible || subtreeFlags & 8192 || 16785408 === (subtreeFlags & 16785408)) {
				if (suspendedCommitReason = {
					stylesheets: null,
					count: 0,
					imgCount: 0,
					imgBytes: 0,
					suspenseyImages: [],
					waitingForImages: !0,
					waitingForViewTransition: !1,
					unsuspend: noop$1
				}, appearingViewTransitions = null, accumulateSuspenseyCommitOnFiber(finishedWork, lanes, suspendedCommitReason), isViewTransitionEligible && (subtreeFlags = suspendedCommitReason, isViewTransitionEligible = root.containerInfo, isViewTransitionEligible = (9 === isViewTransitionEligible.nodeType ? isViewTransitionEligible : isViewTransitionEligible.ownerDocument).__reactViewTransition, null != isViewTransitionEligible && (subtreeFlags.count++, subtreeFlags.waitingForViewTransition = !0, subtreeFlags = onUnsuspend.bind(subtreeFlags), isViewTransitionEligible.finished.then(subtreeFlags, subtreeFlags))), subtreeFlags = (lanes & 62914560) === lanes ? globalMostRecentFallbackTime - now() : (lanes & 4194048) === lanes ? globalMostRecentTransitionTime - now() : 0, subtreeFlags = waitForCommitToBeReady(suspendedCommitReason, subtreeFlags), null !== subtreeFlags) {
					pendingEffectsLanes = lanes;
					root.cancelPendingCommit = subtreeFlags(completeRoot.bind(null, root, finishedWork, lanes, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, spawnedLane, updatedLanes, suspendedRetryLanes, didSkipSuspendedSiblings, exitStatus, suspendedCommitReason, null, completedRenderStartTime, completedRenderEndTime));
					markRootSuspended(root, lanes, spawnedLane, !didSkipSuspendedSiblings);
					return;
				}
			}
			completeRoot(root, finishedWork, lanes, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, spawnedLane, updatedLanes, suspendedRetryLanes, didSkipSuspendedSiblings, exitStatus, suspendedCommitReason);
		}
		function isRenderConsistentWithExternalStores(finishedWork) {
			for (var node = finishedWork;;) {
				var tag = node.tag;
				if ((0 === tag || 11 === tag || 15 === tag) && node.flags & 16384 && (tag = node.updateQueue, null !== tag && (tag = tag.stores, null !== tag))) for (var i = 0; i < tag.length; i++) {
					var check = tag[i], getSnapshot = check.getSnapshot;
					check = check.value;
					try {
						if (!objectIs(getSnapshot(), check)) return !1;
					} catch (error) {
						return !1;
					}
				}
				tag = node.child;
				if (node.subtreeFlags & 16384 && null !== tag) tag.return = node, node = tag;
				else {
					if (node === finishedWork) break;
					for (; null === node.sibling;) {
						if (null === node.return || node.return === finishedWork) return !0;
						node = node.return;
					}
					node.sibling.return = node.return;
					node = node.sibling;
				}
			}
			return !0;
		}
		function markRootSuspended(root, suspendedLanes, spawnedLane, didAttemptEntireTree) {
			suspendedLanes = getEntangledLanes(root, suspendedLanes);
			suspendedLanes &= ~workInProgressRootPingedLanes;
			suspendedLanes &= ~workInProgressRootInterleavedUpdatedLanes;
			root.suspendedLanes |= suspendedLanes;
			root.pingedLanes &= ~suspendedLanes;
			didAttemptEntireTree && (root.warmLanes |= suspendedLanes);
			didAttemptEntireTree = root.expirationTimes;
			for (var lanes = suspendedLanes; 0 < lanes;) {
				var index$6 = 31 - clz32(lanes), lane = 1 << index$6;
				didAttemptEntireTree[index$6] = -1;
				lanes &= ~lane;
			}
			0 !== spawnedLane && markSpawnedDeferredLane(root, spawnedLane, suspendedLanes);
		}
		function flushSyncWork$1() {
			return 0 === (executionContext & 6) ? (flushSyncWorkAcrossRoots_impl(0, !1), !1) : !0;
		}
		function resetWorkInProgressStack() {
			if (null !== workInProgress) {
				if (0 === workInProgressSuspendedReason) var interruptedWork = workInProgress.return;
				else interruptedWork = workInProgress, lastContextDependency = currentlyRenderingFiber$1 = null, resetHooksOnUnwind(interruptedWork), thenableState$1 = null, thenableIndexCounter$1 = 0, interruptedWork = workInProgress;
				for (; null !== interruptedWork;) unwindInterruptedWork(interruptedWork.alternate, interruptedWork), interruptedWork = interruptedWork.return;
				workInProgress = null;
			}
		}
		function prepareFreshStack(root, lanes) {
			var timeoutHandle = root.timeoutHandle;
			-1 !== timeoutHandle && (root.timeoutHandle = -1, cancelTimeout(timeoutHandle));
			timeoutHandle = root.cancelPendingCommit;
			null !== timeoutHandle && (root.cancelPendingCommit = null, timeoutHandle());
			pendingEffectsLanes = 0;
			resetWorkInProgressStack();
			workInProgressRoot = root;
			workInProgress = timeoutHandle = createWorkInProgress(root.current, null);
			workInProgressRootRenderLanes = lanes;
			workInProgressSuspendedReason = 0;
			workInProgressThrownValue = null;
			workInProgressRootDidSkipSuspendedSiblings = !1;
			workInProgressRootIsPrerendering = checkIfRootIsPrerendering(root, lanes);
			workInProgressRootDidAttachPingListener = !1;
			workInProgressSuspendedRetryLanes = workInProgressDeferredLane = workInProgressRootPingedLanes = workInProgressRootInterleavedUpdatedLanes = workInProgressRootSkippedLanes = workInProgressRootExitStatus = 0;
			workInProgressRootRecoverableErrors = workInProgressRootConcurrentErrors = null;
			workInProgressRootDidIncludeRecursiveRenderUpdate = !1;
			entangledRenderLanes = getEntangledLanes(root, lanes);
			finishQueueingConcurrentUpdates();
			return timeoutHandle;
		}
		function handleThrow(root, thrownValue) {
			currentlyRenderingFiber = null;
			ReactSharedInternals.H = ContextOnlyDispatcher;
			thrownValue === SuspenseException || thrownValue === SuspenseActionException ? (thrownValue = getSuspendedThenable(), workInProgressSuspendedReason = 3) : thrownValue === SuspenseyCommitException ? (thrownValue = getSuspendedThenable(), workInProgressSuspendedReason = 4) : workInProgressSuspendedReason = thrownValue === SelectiveHydrationException ? 8 : null !== thrownValue && "object" === typeof thrownValue && "function" === typeof thrownValue.then ? 6 : 1;
			workInProgressThrownValue = thrownValue;
			null === workInProgress && (workInProgressRootExitStatus = 1, logUncaughtError(root, createCapturedValueAtFiber(thrownValue, root.current)));
		}
		function shouldRemainOnPreviousScreen() {
			var handler = suspenseHandlerStackCursor.current;
			return null === handler ? !0 : (workInProgressRootRenderLanes & 4194048) === workInProgressRootRenderLanes ? null === shellBoundary ? !0 : !1 : (workInProgressRootRenderLanes & 62914560) === workInProgressRootRenderLanes || 0 !== (workInProgressRootRenderLanes & 536870912) ? handler === shellBoundary : !1;
		}
		function pushDispatcher() {
			var prevDispatcher = ReactSharedInternals.H;
			ReactSharedInternals.H = ContextOnlyDispatcher;
			return null === prevDispatcher ? ContextOnlyDispatcher : prevDispatcher;
		}
		function pushAsyncDispatcher() {
			var prevAsyncDispatcher = ReactSharedInternals.A;
			ReactSharedInternals.A = DefaultAsyncDispatcher;
			return prevAsyncDispatcher;
		}
		function renderDidSuspendDelayIfPossible() {
			workInProgressRootExitStatus = 4;
			workInProgressRootDidSkipSuspendedSiblings || (workInProgressRootRenderLanes & 4194048) !== workInProgressRootRenderLanes && null !== suspenseHandlerStackCursor.current || (workInProgressRootIsPrerendering = !0);
			0 === (workInProgressRootSkippedLanes & 134217727) && 0 === (workInProgressRootInterleavedUpdatedLanes & 134217727) || null === workInProgressRoot || markRootSuspended(workInProgressRoot, workInProgressRootRenderLanes, workInProgressDeferredLane, !1);
		}
		function renderRootSync(root, lanes, shouldYieldForPrerendering) {
			var prevExecutionContext = executionContext;
			executionContext |= 2;
			var prevDispatcher = pushDispatcher(), prevAsyncDispatcher = pushAsyncDispatcher();
			if (workInProgressRoot !== root || workInProgressRootRenderLanes !== lanes) workInProgressTransitions = null, prepareFreshStack(root, lanes);
			lanes = !1;
			var exitStatus = workInProgressRootExitStatus;
			a: do
				try {
					if (0 !== workInProgressSuspendedReason && null !== workInProgress) {
						var unitOfWork = workInProgress, thrownValue = workInProgressThrownValue;
						switch (workInProgressSuspendedReason) {
							case 8:
								resetWorkInProgressStack();
								exitStatus = 6;
								break a;
							case 3:
							case 2:
							case 9:
							case 6:
								null === suspenseHandlerStackCursor.current && (lanes = !0);
								var reason = workInProgressSuspendedReason;
								workInProgressSuspendedReason = 0;
								workInProgressThrownValue = null;
								throwAndUnwindWorkLoop(root, unitOfWork, thrownValue, reason);
								if (shouldYieldForPrerendering && workInProgressRootIsPrerendering) {
									exitStatus = 0;
									break a;
								}
								break;
							default: reason = workInProgressSuspendedReason, workInProgressSuspendedReason = 0, workInProgressThrownValue = null, throwAndUnwindWorkLoop(root, unitOfWork, thrownValue, reason);
						}
					}
					workLoopSync();
					exitStatus = workInProgressRootExitStatus;
					break;
				} catch (thrownValue$184) {
					handleThrow(root, thrownValue$184);
				}
			while (1);
			lanes && root.shellSuspendCounter++;
			lastContextDependency = currentlyRenderingFiber$1 = null;
			executionContext = prevExecutionContext;
			ReactSharedInternals.H = prevDispatcher;
			ReactSharedInternals.A = prevAsyncDispatcher;
			null === workInProgress && (workInProgressRoot = null, workInProgressRootRenderLanes = 0, finishQueueingConcurrentUpdates());
			return exitStatus;
		}
		function workLoopSync() {
			for (; null !== workInProgress;) performUnitOfWork(workInProgress);
		}
		function renderRootConcurrent(root, lanes) {
			var prevExecutionContext = executionContext;
			executionContext |= 2;
			var prevDispatcher = pushDispatcher(), prevAsyncDispatcher = pushAsyncDispatcher();
			workInProgressRoot !== root || workInProgressRootRenderLanes !== lanes ? (workInProgressTransitions = null, workInProgressRootRenderTargetTime = now() + 500, prepareFreshStack(root, lanes)) : workInProgressRootIsPrerendering = checkIfRootIsPrerendering(root, lanes);
			a: do
				try {
					if (0 !== workInProgressSuspendedReason && null !== workInProgress) {
						lanes = workInProgress;
						var thrownValue = workInProgressThrownValue;
						b: switch (workInProgressSuspendedReason) {
							case 1:
								workInProgressSuspendedReason = 0;
								workInProgressThrownValue = null;
								throwAndUnwindWorkLoop(root, lanes, thrownValue, 1);
								break;
							case 2:
							case 9:
								if (isThenableResolved(thrownValue)) {
									workInProgressSuspendedReason = 0;
									workInProgressThrownValue = null;
									replaySuspendedUnitOfWork(lanes);
									break;
								}
								lanes = function() {
									2 !== workInProgressSuspendedReason && 9 !== workInProgressSuspendedReason || workInProgressRoot !== root || (workInProgressSuspendedReason = 7);
									ensureRootIsScheduled(root);
								};
								thrownValue.then(lanes, lanes);
								break a;
							case 3:
								workInProgressSuspendedReason = 7;
								break a;
							case 4:
								workInProgressSuspendedReason = 5;
								break a;
							case 7:
								isThenableResolved(thrownValue) ? (workInProgressSuspendedReason = 0, workInProgressThrownValue = null, replaySuspendedUnitOfWork(lanes)) : (workInProgressSuspendedReason = 0, workInProgressThrownValue = null, throwAndUnwindWorkLoop(root, lanes, thrownValue, 7));
								break;
							case 5:
								var resource = null;
								switch (workInProgress.tag) {
									case 26: resource = workInProgress.memoizedState;
									case 5:
									case 27:
										var hostFiber = workInProgress;
										if (resource ? preloadResource(resource) : hostFiber.stateNode.complete) {
											workInProgressSuspendedReason = 0;
											workInProgressThrownValue = null;
											var sibling = hostFiber.sibling;
											if (null !== sibling) workInProgress = sibling;
											else {
												var returnFiber = hostFiber.return;
												null !== returnFiber ? (workInProgress = returnFiber, completeUnitOfWork(returnFiber)) : workInProgress = null;
											}
											break b;
										}
								}
								workInProgressSuspendedReason = 0;
								workInProgressThrownValue = null;
								throwAndUnwindWorkLoop(root, lanes, thrownValue, 5);
								break;
							case 6:
								workInProgressSuspendedReason = 0;
								workInProgressThrownValue = null;
								throwAndUnwindWorkLoop(root, lanes, thrownValue, 6);
								break;
							case 8:
								resetWorkInProgressStack();
								workInProgressRootExitStatus = 6;
								break a;
							default: throw Error(formatProdErrorMessage(462));
						}
					}
					workLoopConcurrentByScheduler();
					break;
				} catch (thrownValue$186) {
					handleThrow(root, thrownValue$186);
				}
			while (1);
			lastContextDependency = currentlyRenderingFiber$1 = null;
			ReactSharedInternals.H = prevDispatcher;
			ReactSharedInternals.A = prevAsyncDispatcher;
			executionContext = prevExecutionContext;
			if (null !== workInProgress) return 0;
			workInProgressRoot = null;
			workInProgressRootRenderLanes = 0;
			finishQueueingConcurrentUpdates();
			return workInProgressRootExitStatus;
		}
		function workLoopConcurrentByScheduler() {
			for (; null !== workInProgress && !shouldYield();) performUnitOfWork(workInProgress);
		}
		function performUnitOfWork(unitOfWork) {
			var next = beginWork(unitOfWork.alternate, unitOfWork, entangledRenderLanes);
			unitOfWork.memoizedProps = unitOfWork.pendingProps;
			null === next ? completeUnitOfWork(unitOfWork) : workInProgress = next;
		}
		function replaySuspendedUnitOfWork(unitOfWork) {
			var next = unitOfWork;
			var current = next.alternate;
			switch (next.tag) {
				case 15:
				case 0:
					next = replayFunctionComponent(current, next, next.pendingProps, next.type, void 0, workInProgressRootRenderLanes);
					break;
				case 11:
					next = replayFunctionComponent(current, next, next.pendingProps, next.type.render, next.ref, workInProgressRootRenderLanes);
					break;
				case 5:
					resetHooksOnUnwind(next);
					var fiber = next;
					fiber === hydrationParentFiber && (isHydrating ? (popToNextHostParent(fiber), 5 === fiber.tag && null != fiber.stateNode && (nextHydratableInstance = fiber.stateNode)) : (popToNextHostParent(fiber), isHydrating = !0));
				default: unwindInterruptedWork(current, next), next = workInProgress = resetWorkInProgress(next, entangledRenderLanes), next = beginWork(current, next, entangledRenderLanes);
			}
			unitOfWork.memoizedProps = unitOfWork.pendingProps;
			null === next ? completeUnitOfWork(unitOfWork) : workInProgress = next;
		}
		function throwAndUnwindWorkLoop(root, unitOfWork, thrownValue, suspendedReason) {
			lastContextDependency = currentlyRenderingFiber$1 = null;
			resetHooksOnUnwind(unitOfWork);
			thenableState$1 = null;
			thenableIndexCounter$1 = 0;
			var returnFiber = unitOfWork.return;
			try {
				if (throwException(root, returnFiber, unitOfWork, thrownValue, workInProgressRootRenderLanes)) {
					workInProgressRootExitStatus = 1;
					logUncaughtError(root, createCapturedValueAtFiber(thrownValue, root.current));
					workInProgress = null;
					return;
				}
			} catch (error) {
				if (null !== returnFiber) throw workInProgress = returnFiber, error;
				workInProgressRootExitStatus = 1;
				logUncaughtError(root, createCapturedValueAtFiber(thrownValue, root.current));
				workInProgress = null;
				return;
			}
			if (unitOfWork.flags & 32768) {
				if (isHydrating || 1 === suspendedReason) root = !0;
				else if (workInProgressRootIsPrerendering || 0 !== (workInProgressRootRenderLanes & 536870912)) root = !1;
				else if (workInProgressRootDidSkipSuspendedSiblings = root = !0, 2 === suspendedReason || 9 === suspendedReason || 3 === suspendedReason || 6 === suspendedReason) suspendedReason = suspenseHandlerStackCursor.current, null !== suspendedReason && 13 === suspendedReason.tag && (suspendedReason.flags |= 16384);
				unwindUnitOfWork(unitOfWork, root);
			} else completeUnitOfWork(unitOfWork);
		}
		function completeUnitOfWork(unitOfWork) {
			var completedWork = unitOfWork;
			do {
				if (0 !== (completedWork.flags & 32768)) {
					unwindUnitOfWork(completedWork, workInProgressRootDidSkipSuspendedSiblings);
					return;
				}
				unitOfWork = completedWork.return;
				var next = completeWork(completedWork.alternate, completedWork, entangledRenderLanes);
				if (null !== next) {
					workInProgress = next;
					return;
				}
				completedWork = completedWork.sibling;
				if (null !== completedWork) {
					workInProgress = completedWork;
					return;
				}
				workInProgress = completedWork = unitOfWork;
			} while (null !== completedWork);
			0 === workInProgressRootExitStatus && (workInProgressRootExitStatus = 5);
		}
		function unwindUnitOfWork(unitOfWork, skipSiblings) {
			do {
				var next = unwindWork(unitOfWork.alternate, unitOfWork);
				if (null !== next) {
					next.flags &= 32767;
					workInProgress = next;
					return;
				}
				next = unitOfWork.return;
				null !== next && (next.flags |= 32768, next.subtreeFlags = 0, next.deletions = null);
				if (!skipSiblings && (unitOfWork = unitOfWork.sibling, null !== unitOfWork)) {
					workInProgress = unitOfWork;
					return;
				}
				workInProgress = unitOfWork = next;
			} while (null !== unitOfWork);
			workInProgressRootExitStatus = 6;
			workInProgress = null;
		}
		function completeRoot(root, finishedWork, lanes, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, spawnedLane, updatedLanes, suspendedRetryLanes, didSkipSuspendedSiblings, exitStatus, suspendedState) {
			root.cancelPendingCommit = null;
			do
				flushPendingEffects();
			while (0 !== pendingEffectsStatus);
			if (0 !== (executionContext & 6)) throw Error(formatProdErrorMessage(327));
			if (null !== finishedWork) {
				if (finishedWork === root.current) throw Error(formatProdErrorMessage(177));
				root === workInProgressRoot && (workInProgress = workInProgressRoot = null, workInProgressRootRenderLanes = 0);
				pendingFinishedWork = finishedWork;
				pendingEffectsRoot = root;
				pendingEffectsLanes = lanes;
				pendingPassiveTransitions = transitions;
				pendingRecoverableErrors = recoverableErrors;
				commitRoot(root, finishedWork, lanes, spawnedLane, updatedLanes, suspendedRetryLanes, suspendedState);
			}
		}
		function commitRoot(root, finishedWork, lanes, spawnedLane, updatedLanes, suspendedRetryLanes, suspendedState) {
			var remainingLanes = finishedWork.lanes | finishedWork.childLanes;
			pendingEffectsRemainingLanes = remainingLanes;
			remainingLanes |= concurrentlyUpdatedLanes;
			markRootFinished(root, lanes, remainingLanes, spawnedLane, updatedLanes, suspendedRetryLanes);
			pendingViewTransitionEvents = null;
			(lanes & 335544064) === lanes ? (pendingTransitionTypes = claimQueuedTransitionTypes(root), spawnedLane = 10262) : (pendingTransitionTypes = null, spawnedLane = 10256);
			0 !== (finishedWork.subtreeFlags & spawnedLane) || 0 !== (finishedWork.flags & spawnedLane) ? (root.callbackNode = null, root.callbackPriority = 0, scheduleCallback$1(NormalPriority$1, function() {
				flushPassiveEffects();
				return null;
			})) : (root.callbackNode = null, root.callbackPriority = 0);
			shouldStartViewTransition = !1;
			spawnedLane = 0 !== (finishedWork.flags & 13878);
			if (0 !== (finishedWork.subtreeFlags & 13878) || spawnedLane) {
				spawnedLane = ReactSharedInternals.T;
				ReactSharedInternals.T = null;
				updatedLanes = ReactDOMSharedInternals.p;
				ReactDOMSharedInternals.p = 2;
				suspendedRetryLanes = executionContext;
				executionContext |= 4;
				try {
					commitBeforeMutationEffects(root, finishedWork, lanes);
				} finally {
					executionContext = suspendedRetryLanes, ReactDOMSharedInternals.p = updatedLanes, ReactSharedInternals.T = spawnedLane;
				}
			}
			pendingEffectsStatus = 1;
			shouldStartViewTransition ? pendingViewTransition = startViewTransition(suspendedState, root.containerInfo, pendingTransitionTypes, flushMutationEffects, flushLayoutEffects, flushAfterMutationEffects, flushSpawnedWork, flushPassiveEffects, reportViewTransitionError, null, null) : (flushMutationEffects(), flushLayoutEffects(), flushSpawnedWork());
		}
		function reportViewTransitionError(error) {
			if (0 !== pendingEffectsStatus) {
				var onRecoverableError = pendingEffectsRoot.onRecoverableError;
				onRecoverableError(error, { componentStack: null });
			}
		}
		function flushAfterMutationEffects() {
			3 === pendingEffectsStatus && (pendingEffectsStatus = 0, commitAfterMutationEffectsOnFiber(pendingFinishedWork, pendingEffectsRoot), pendingEffectsStatus = 4);
		}
		function flushMutationEffects() {
			if (1 === pendingEffectsStatus) {
				pendingEffectsStatus = 0;
				var root = pendingEffectsRoot, finishedWork = pendingFinishedWork, lanes = pendingEffectsLanes, rootMutationHasEffect = 0 !== (finishedWork.flags & 13878);
				if (0 !== (finishedWork.subtreeFlags & 13878) || rootMutationHasEffect) {
					rootMutationHasEffect = ReactSharedInternals.T;
					ReactSharedInternals.T = null;
					var previousPriority = ReactDOMSharedInternals.p;
					ReactDOMSharedInternals.p = 2;
					var prevExecutionContext = executionContext;
					executionContext |= 4;
					try {
						inUpdateViewTransition = rootViewTransitionAffected = !1;
						commitMutationEffectsOnFiber(finishedWork, root, lanes);
						lanes = selectionInformation;
						var curFocusedElem = getActiveElementDeep(root.containerInfo), priorFocusedElem = lanes.focusedElem, priorSelectionRange = lanes.selectionRange;
						if (curFocusedElem !== priorFocusedElem && priorFocusedElem && priorFocusedElem.ownerDocument && containsNode(priorFocusedElem.ownerDocument.documentElement, priorFocusedElem)) {
							if (null !== priorSelectionRange && hasSelectionCapabilities(priorFocusedElem)) {
								var start = priorSelectionRange.start, end = priorSelectionRange.end;
								void 0 === end && (end = start);
								if ("selectionStart" in priorFocusedElem) priorFocusedElem.selectionStart = start, priorFocusedElem.selectionEnd = Math.min(end, priorFocusedElem.value.length);
								else {
									var doc = priorFocusedElem.ownerDocument || document, win = doc && doc.defaultView || window;
									if (win.getSelection) {
										var selection = win.getSelection(), length = priorFocusedElem.textContent.length, start$jscomp$0 = Math.min(priorSelectionRange.start, length), end$jscomp$0 = void 0 === priorSelectionRange.end ? start$jscomp$0 : Math.min(priorSelectionRange.end, length);
										!selection.extend && start$jscomp$0 > end$jscomp$0 && (curFocusedElem = end$jscomp$0, end$jscomp$0 = start$jscomp$0, start$jscomp$0 = curFocusedElem);
										var startMarker = getNodeForCharacterOffset(priorFocusedElem, start$jscomp$0), endMarker = getNodeForCharacterOffset(priorFocusedElem, end$jscomp$0);
										if (startMarker && endMarker && (1 !== selection.rangeCount || selection.anchorNode !== startMarker.node || selection.anchorOffset !== startMarker.offset || selection.focusNode !== endMarker.node || selection.focusOffset !== endMarker.offset)) {
											var range = doc.createRange();
											range.setStart(startMarker.node, startMarker.offset);
											selection.removeAllRanges();
											start$jscomp$0 > end$jscomp$0 ? (selection.addRange(range), selection.extend(endMarker.node, endMarker.offset)) : (range.setEnd(endMarker.node, endMarker.offset), selection.addRange(range));
										}
									}
								}
							}
							doc = [];
							for (selection = priorFocusedElem; selection = selection.parentNode;) 1 === selection.nodeType && doc.push({
								element: selection,
								left: selection.scrollLeft,
								top: selection.scrollTop
							});
							"function" === typeof priorFocusedElem.focus && priorFocusedElem.focus();
							for (priorFocusedElem = 0; priorFocusedElem < doc.length; priorFocusedElem++) {
								var info = doc[priorFocusedElem];
								info.element.scrollLeft = info.left;
								info.element.scrollTop = info.top;
							}
						}
						_enabled = !!eventsEnabled;
						selectionInformation = eventsEnabled = null;
					} finally {
						executionContext = prevExecutionContext, ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = rootMutationHasEffect;
					}
				}
				root.current = finishedWork;
				pendingEffectsStatus = 2;
			}
		}
		function flushLayoutEffects() {
			if (2 === pendingEffectsStatus) {
				pendingEffectsStatus = 0;
				var root = pendingEffectsRoot, finishedWork = pendingFinishedWork, rootHasLayoutEffect = 0 !== (finishedWork.flags & 8772);
				if (0 !== (finishedWork.subtreeFlags & 8772) || rootHasLayoutEffect) {
					rootHasLayoutEffect = ReactSharedInternals.T;
					ReactSharedInternals.T = null;
					var previousPriority = ReactDOMSharedInternals.p;
					ReactDOMSharedInternals.p = 2;
					var prevExecutionContext = executionContext;
					executionContext |= 4;
					try {
						commitLayoutEffectOnFiber(root, finishedWork.alternate, finishedWork);
					} finally {
						executionContext = prevExecutionContext, ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = rootHasLayoutEffect;
					}
				}
				pendingEffectsStatus = 3;
			}
		}
		function flushSpawnedWork() {
			if (4 === pendingEffectsStatus || 3 === pendingEffectsStatus) {
				pendingEffectsStatus = 0;
				var committedViewTransition = pendingViewTransition;
				pendingViewTransition = null;
				requestPaint();
				var root = pendingEffectsRoot, finishedWork = pendingFinishedWork, lanes = pendingEffectsLanes, recoverableErrors = pendingRecoverableErrors, passiveSubtreeMask = (lanes & 335544064) === lanes ? 10262 : 10256;
				0 !== (finishedWork.subtreeFlags & passiveSubtreeMask) || 0 !== (finishedWork.flags & passiveSubtreeMask) ? pendingEffectsStatus = 5 : (pendingEffectsStatus = 0, pendingFinishedWork = pendingEffectsRoot = null, releaseRootPooledCache(root, root.pendingLanes));
				passiveSubtreeMask = root.pendingLanes;
				0 === passiveSubtreeMask && (legacyErrorBoundariesThatAlreadyFailed = null);
				lanesToEventPriority(lanes);
				finishedWork = finishedWork.stateNode;
				if (injectedHook && "function" === typeof injectedHook.onCommitFiberRoot) try {
					injectedHook.onCommitFiberRoot(rendererID, finishedWork, void 0, 128 === (finishedWork.current.flags & 128));
				} catch (err) {}
				if (null !== recoverableErrors) {
					finishedWork = ReactSharedInternals.T;
					passiveSubtreeMask = ReactDOMSharedInternals.p;
					ReactDOMSharedInternals.p = 2;
					ReactSharedInternals.T = null;
					try {
						for (var onRecoverableError = root.onRecoverableError, i = 0; i < recoverableErrors.length; i++) {
							var recoverableError = recoverableErrors[i];
							onRecoverableError(recoverableError.value, { componentStack: recoverableError.stack });
						}
					} finally {
						ReactSharedInternals.T = finishedWork, ReactDOMSharedInternals.p = passiveSubtreeMask;
					}
				}
				recoverableErrors = pendingViewTransitionEvents;
				onRecoverableError = pendingTransitionTypes;
				pendingTransitionTypes = null;
				if (null !== recoverableErrors && (pendingViewTransitionEvents = null, null === onRecoverableError && (onRecoverableError = []), null !== committedViewTransition)) for (recoverableError = 0; recoverableError < recoverableErrors.length; recoverableError++) finishedWork = (0, recoverableErrors[recoverableError])(onRecoverableError), void 0 !== finishedWork && committedViewTransition.finished.finally(finishedWork);
				0 !== (pendingEffectsLanes & 3) && flushPendingEffects();
				ensureRootIsScheduled(root);
				passiveSubtreeMask = root.pendingLanes;
				0 !== (lanes & 261930) && 0 !== (passiveSubtreeMask & 42) ? root === rootWithNestedUpdates ? nestedUpdateCount++ : (nestedUpdateCount = 0, rootWithNestedUpdates = root) : (nestedUpdateCount = 0, rootWithNestedUpdates = null);
				flushSyncWorkAcrossRoots_impl(0, !1);
			}
		}
		function releaseRootPooledCache(root, remainingLanes) {
			0 === (root.pooledCacheLanes &= remainingLanes) && (remainingLanes = root.pooledCache, null != remainingLanes && (root.pooledCache = null, releaseCache(remainingLanes)));
		}
		function flushPendingEffects() {
			null !== pendingViewTransition && (pendingViewTransition.skipTransition(), pendingViewTransition = null);
			flushMutationEffects();
			flushLayoutEffects();
			flushSpawnedWork();
			return flushPassiveEffects();
		}
		function flushPassiveEffects() {
			if (5 !== pendingEffectsStatus) return !1;
			var root = pendingEffectsRoot, remainingLanes = pendingEffectsRemainingLanes;
			pendingEffectsRemainingLanes = 0;
			var renderPriority = lanesToEventPriority(pendingEffectsLanes), prevTransition = ReactSharedInternals.T, previousPriority = ReactDOMSharedInternals.p;
			try {
				ReactDOMSharedInternals.p = 32 > renderPriority ? 32 : renderPriority;
				ReactSharedInternals.T = null;
				renderPriority = pendingPassiveTransitions;
				pendingPassiveTransitions = null;
				var root$jscomp$0 = pendingEffectsRoot, lanes = pendingEffectsLanes;
				pendingEffectsStatus = 0;
				pendingFinishedWork = pendingEffectsRoot = null;
				pendingEffectsLanes = 0;
				if (0 !== (executionContext & 6)) throw Error(formatProdErrorMessage(331));
				var prevExecutionContext = executionContext;
				executionContext |= 4;
				commitPassiveUnmountOnFiber(root$jscomp$0.current);
				commitPassiveMountOnFiber(root$jscomp$0, root$jscomp$0.current, lanes, renderPriority);
				executionContext = prevExecutionContext;
				flushSyncWorkAcrossRoots_impl(0, !1);
				if (injectedHook && "function" === typeof injectedHook.onPostCommitFiberRoot) try {
					injectedHook.onPostCommitFiberRoot(rendererID, root$jscomp$0);
				} catch (err) {}
				return !0;
			} finally {
				ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = prevTransition, releaseRootPooledCache(root, remainingLanes);
			}
		}
		function captureCommitPhaseErrorOnRoot(rootFiber, sourceFiber, error) {
			sourceFiber = createCapturedValueAtFiber(error, sourceFiber);
			sourceFiber = createRootErrorUpdate(rootFiber.stateNode, sourceFiber, 2);
			rootFiber = enqueueUpdate(rootFiber, sourceFiber, 2);
			null !== rootFiber && (markRootUpdated$1(rootFiber, 2), ensureRootIsScheduled(rootFiber));
		}
		function captureCommitPhaseError(sourceFiber, nearestMountedAncestor, error) {
			if (3 === sourceFiber.tag) captureCommitPhaseErrorOnRoot(sourceFiber, sourceFiber, error);
			else for (; null !== nearestMountedAncestor;) {
				if (3 === nearestMountedAncestor.tag) {
					captureCommitPhaseErrorOnRoot(nearestMountedAncestor, sourceFiber, error);
					break;
				} else if (1 === nearestMountedAncestor.tag) {
					var instance = nearestMountedAncestor.stateNode;
					if ("function" === typeof nearestMountedAncestor.type.getDerivedStateFromError || "function" === typeof instance.componentDidCatch && (null === legacyErrorBoundariesThatAlreadyFailed || !legacyErrorBoundariesThatAlreadyFailed.has(instance))) {
						sourceFiber = createCapturedValueAtFiber(error, sourceFiber);
						error = createClassErrorUpdate(2);
						instance = enqueueUpdate(nearestMountedAncestor, error, 2);
						null !== instance && (initializeClassErrorUpdate(error, instance, nearestMountedAncestor, sourceFiber), markRootUpdated$1(instance, 2), ensureRootIsScheduled(instance));
						break;
					}
				}
				nearestMountedAncestor = nearestMountedAncestor.return;
			}
		}
		function attachPingListener(root, wakeable, lanes) {
			var pingCache = root.pingCache;
			if (null === pingCache) {
				pingCache = root.pingCache = new PossiblyWeakMap();
				var threadIDs = new Set();
				pingCache.set(wakeable, threadIDs);
			} else threadIDs = pingCache.get(wakeable), void 0 === threadIDs && (threadIDs = new Set(), pingCache.set(wakeable, threadIDs));
			threadIDs.has(lanes) || (workInProgressRootDidAttachPingListener = !0, threadIDs.add(lanes), root = pingSuspendedRoot.bind(null, root, wakeable, lanes), wakeable.then(root, root));
		}
		function pingSuspendedRoot(root, wakeable, pingedLanes) {
			var pingCache = root.pingCache;
			null !== pingCache && pingCache.delete(wakeable);
			root.pingedLanes |= root.suspendedLanes & pingedLanes;
			root.warmLanes &= ~pingedLanes;
			workInProgressRoot === root && (workInProgressRootRenderLanes & pingedLanes) === pingedLanes && (4 === workInProgressRootExitStatus || 3 === workInProgressRootExitStatus && (workInProgressRootRenderLanes & 62914560) === workInProgressRootRenderLanes && 300 > now() - globalMostRecentFallbackTime ? 0 === (executionContext & 2) ? prepareFreshStack(root, 0) : workInProgressRootPingedLanes |= pingedLanes : workInProgressRootPingedLanes |= pingedLanes, workInProgressSuspendedRetryLanes === workInProgressRootRenderLanes && (workInProgressSuspendedRetryLanes = 0));
			ensureRootIsScheduled(root);
		}
		function retryTimedOutBoundary(boundaryFiber, retryLane) {
			0 === retryLane && (retryLane = claimNextRetryLane());
			boundaryFiber = enqueueConcurrentRenderForLane(boundaryFiber, retryLane);
			null !== boundaryFiber && (markRootUpdated$1(boundaryFiber, retryLane), ensureRootIsScheduled(boundaryFiber));
		}
		function retryDehydratedSuspenseBoundary(boundaryFiber) {
			var suspenseState = boundaryFiber.memoizedState, retryLane = 0;
			null !== suspenseState && (retryLane = suspenseState.retryLane);
			retryTimedOutBoundary(boundaryFiber, retryLane);
		}
		function resolveRetryWakeable(boundaryFiber, wakeable) {
			var retryLane = 0;
			switch (boundaryFiber.tag) {
				case 31:
				case 13:
					var retryCache = boundaryFiber.stateNode;
					var suspenseState = boundaryFiber.memoizedState;
					null !== suspenseState && (retryLane = suspenseState.retryLane);
					break;
				case 19:
					retryCache = boundaryFiber.stateNode;
					break;
				case 22:
					retryCache = boundaryFiber.stateNode._retryCache;
					break;
				default: throw Error(formatProdErrorMessage(314));
			}
			null !== retryCache && retryCache.delete(wakeable);
			retryTimedOutBoundary(boundaryFiber, retryLane);
		}
		function scheduleCallback$1(priorityLevel, callback) {
			return scheduleCallback$3(priorityLevel, callback);
		}
		var firstScheduledRoot = null;
		var lastScheduledRoot = null;
		var didScheduleMicrotask = !1;
		var mightHavePendingSyncWork = !1;
		var isFlushingWork = !1;
		var currentEventTransitionLane = 0;
		function ensureRootIsScheduled(root) {
			root !== lastScheduledRoot && null === root.next && (null === lastScheduledRoot ? firstScheduledRoot = lastScheduledRoot = root : lastScheduledRoot = lastScheduledRoot.next = root);
			mightHavePendingSyncWork = !0;
			didScheduleMicrotask || (didScheduleMicrotask = !0, scheduleImmediateRootScheduleTask());
		}
		function flushSyncWorkAcrossRoots_impl(syncTransitionLanes, onlyLegacy) {
			if (!isFlushingWork && mightHavePendingSyncWork) {
				isFlushingWork = !0;
				do {
					var didPerformSomeWork = !1;
					for (var root$190 = firstScheduledRoot; null !== root$190;) {
						if (!onlyLegacy) if (0 !== syncTransitionLanes) {
							var pendingLanes = root$190.pendingLanes;
							if (0 === pendingLanes) var JSCompiler_inline_result = 0;
							else {
								var suspendedLanes = root$190.suspendedLanes, pingedLanes = root$190.pingedLanes;
								JSCompiler_inline_result = (1 << 31 - clz32(42 | syncTransitionLanes) + 1) - 1;
								JSCompiler_inline_result &= pendingLanes & ~(suspendedLanes & ~pingedLanes);
								JSCompiler_inline_result = JSCompiler_inline_result & 201326741 ? JSCompiler_inline_result & 201326741 | 1 : JSCompiler_inline_result ? JSCompiler_inline_result | 2 : 0;
							}
							0 !== JSCompiler_inline_result && (didPerformSomeWork = !0, performSyncWorkOnRoot(root$190, JSCompiler_inline_result));
						} else JSCompiler_inline_result = workInProgressRootRenderLanes, JSCompiler_inline_result = getNextLanes(root$190, root$190 === workInProgressRoot ? JSCompiler_inline_result : 0, null !== root$190.cancelPendingCommit || -1 !== root$190.timeoutHandle), 0 === (JSCompiler_inline_result & 3) || checkIfRootIsPrerendering(root$190, JSCompiler_inline_result) || (didPerformSomeWork = !0, performSyncWorkOnRoot(root$190, JSCompiler_inline_result));
						root$190 = root$190.next;
					}
				} while (didPerformSomeWork);
				isFlushingWork = !1;
			}
		}
		function processRootScheduleInImmediateTask() {
			processRootScheduleInMicrotask();
		}
		function processRootScheduleInMicrotask() {
			mightHavePendingSyncWork = didScheduleMicrotask = !1;
			var syncTransitionLanes = 0;
			0 !== currentEventTransitionLane && shouldAttemptEagerTransition() && (syncTransitionLanes = currentEventTransitionLane);
			for (var currentTime = now(), prev = null, root = firstScheduledRoot; null !== root;) {
				var next = root.next, nextLanes = scheduleTaskForRootDuringMicrotask(root, currentTime);
				if (0 === nextLanes) root.next = null, null === prev ? firstScheduledRoot = next : prev.next = next, null === next && (lastScheduledRoot = prev);
				else if (prev = root, 0 !== syncTransitionLanes || 0 !== (nextLanes & 3)) mightHavePendingSyncWork = !0;
				root = next;
			}
			0 !== pendingEffectsStatus && 5 !== pendingEffectsStatus || flushSyncWorkAcrossRoots_impl(syncTransitionLanes, !1);
			0 !== currentEventTransitionLane && (currentEventTransitionLane = 0);
		}
		function scheduleTaskForRootDuringMicrotask(root, currentTime) {
			for (var suspendedLanes = root.suspendedLanes, pingedLanes = root.pingedLanes, expirationTimes = root.expirationTimes, lanes = root.pendingLanes & -62914561; 0 < lanes;) {
				var index$5 = 31 - clz32(lanes), lane = 1 << index$5, expirationTime = expirationTimes[index$5];
				if (-1 === expirationTime) {
					if (0 === (lane & suspendedLanes) || 0 !== (lane & pingedLanes)) expirationTimes[index$5] = computeExpirationTime(lane, currentTime);
				} else expirationTime <= currentTime && (root.expiredLanes |= lane);
				lanes &= ~lane;
			}
			currentTime = workInProgressRoot;
			suspendedLanes = workInProgressRootRenderLanes;
			suspendedLanes = getNextLanes(root, root === currentTime ? suspendedLanes : 0, null !== root.cancelPendingCommit || -1 !== root.timeoutHandle);
			pingedLanes = root.callbackNode;
			if (0 === suspendedLanes || root === currentTime && (2 === workInProgressSuspendedReason || 9 === workInProgressSuspendedReason) || null !== root.cancelPendingCommit) return null !== pingedLanes && null !== pingedLanes && cancelCallback$1(pingedLanes), root.callbackNode = null, root.callbackPriority = 0;
			if (0 === (suspendedLanes & 3) || checkIfRootIsPrerendering(root, suspendedLanes)) {
				currentTime = suspendedLanes & -suspendedLanes;
				if (currentTime === root.callbackPriority) return currentTime;
				null !== pingedLanes && cancelCallback$1(pingedLanes);
				switch (lanesToEventPriority(suspendedLanes)) {
					case 2:
					case 8:
						suspendedLanes = UserBlockingPriority;
						break;
					case 32:
						suspendedLanes = NormalPriority$1;
						break;
					case 268435456:
						suspendedLanes = IdlePriority;
						break;
					default: suspendedLanes = NormalPriority$1;
				}
				pingedLanes = performWorkOnRootViaSchedulerTask.bind(null, root);
				suspendedLanes = scheduleCallback$3(suspendedLanes, pingedLanes);
				root.callbackPriority = currentTime;
				root.callbackNode = suspendedLanes;
				return currentTime;
			}
			null !== pingedLanes && null !== pingedLanes && cancelCallback$1(pingedLanes);
			root.callbackPriority = 2;
			root.callbackNode = null;
			return 2;
		}
		function performWorkOnRootViaSchedulerTask(root, didTimeout) {
			if (0 !== pendingEffectsStatus && 5 !== pendingEffectsStatus) return root.callbackNode = null, root.callbackPriority = 0, null;
			var originalCallbackNode = root.callbackNode;
			if (flushPendingEffects() && root.callbackNode !== originalCallbackNode) return null;
			var workInProgressRootRenderLanes$jscomp$0 = workInProgressRootRenderLanes;
			workInProgressRootRenderLanes$jscomp$0 = getNextLanes(root, root === workInProgressRoot ? workInProgressRootRenderLanes$jscomp$0 : 0, null !== root.cancelPendingCommit || -1 !== root.timeoutHandle);
			if (0 === workInProgressRootRenderLanes$jscomp$0) return null;
			performWorkOnRoot(root, workInProgressRootRenderLanes$jscomp$0, didTimeout);
			scheduleTaskForRootDuringMicrotask(root, now());
			return null != root.callbackNode && root.callbackNode === originalCallbackNode ? performWorkOnRootViaSchedulerTask.bind(null, root) : null;
		}
		function performSyncWorkOnRoot(root, lanes) {
			if (flushPendingEffects()) return null;
			performWorkOnRoot(root, lanes, !0);
		}
		function scheduleImmediateRootScheduleTask() {
			scheduleMicrotask(function() {
				0 !== (executionContext & 6) ? scheduleCallback$3(ImmediatePriority, processRootScheduleInImmediateTask) : processRootScheduleInMicrotask();
			});
		}
		function requestTransitionLane() {
			if (0 === currentEventTransitionLane) {
				var actionScopeLane = currentEntangledLane;
				0 === actionScopeLane && (actionScopeLane = nextTransitionUpdateLane, nextTransitionUpdateLane <<= 1, 0 === (nextTransitionUpdateLane & 261888) && (nextTransitionUpdateLane = 256));
				currentEventTransitionLane = actionScopeLane;
			}
			return currentEventTransitionLane;
		}
		function coerceFormActionProp(actionProp) {
			return null == actionProp || "symbol" === typeof actionProp || "boolean" === typeof actionProp ? null : "function" === typeof actionProp ? actionProp : sanitizeURL(actionProp);
		}
		function extractEvents$1(dispatchQueue, domEventName, maybeTargetInst, nativeEvent, nativeEventTarget) {
			if ("submit" === domEventName && maybeTargetInst && maybeTargetInst.stateNode === nativeEventTarget) {
				var action = coerceFormActionProp((nativeEventTarget[internalPropsKey] || null).action), submitter = nativeEvent.submitter;
				submitter && (domEventName = (domEventName = submitter[internalPropsKey] || null) ? coerceFormActionProp(domEventName.formAction) : submitter.getAttribute("formAction"), null !== domEventName && (action = domEventName, submitter = null));
				var event = new SyntheticEvent("action", "action", null, nativeEvent, nativeEventTarget);
				dispatchQueue.push({
					event,
					listeners: [{
						instance: null,
						listener: function() {
							if (nativeEvent.defaultPrevented) {
								if (0 !== currentEventTransitionLane) {
									var formData = new FormData(nativeEventTarget, submitter);
									startHostTransition(maybeTargetInst, {
										pending: !0,
										data: formData,
										method: nativeEventTarget.method,
										action
									}, null, formData);
								}
							} else "function" === typeof action && (event.preventDefault(), formData = new FormData(nativeEventTarget, submitter), startHostTransition(maybeTargetInst, {
								pending: !0,
								data: formData,
								method: nativeEventTarget.method,
								action
							}, action, formData));
						},
						currentTarget: nativeEventTarget
					}]
				});
			}
		}
		for (var i$jscomp$inline_1667 = 0; i$jscomp$inline_1667 < simpleEventPluginEvents.length; i$jscomp$inline_1667++) {
			var eventName$jscomp$inline_1668 = simpleEventPluginEvents[i$jscomp$inline_1667];
			registerSimpleEvent(eventName$jscomp$inline_1668.toLowerCase(), "on" + (eventName$jscomp$inline_1668[0].toUpperCase() + eventName$jscomp$inline_1668.slice(1)));
		}
		registerSimpleEvent(ANIMATION_END, "onAnimationEnd");
		registerSimpleEvent(ANIMATION_ITERATION, "onAnimationIteration");
		registerSimpleEvent(ANIMATION_START, "onAnimationStart");
		registerSimpleEvent("dblclick", "onDoubleClick");
		registerSimpleEvent("focusin", "onFocus");
		registerSimpleEvent("focusout", "onBlur");
		registerSimpleEvent(TRANSITION_RUN, "onTransitionRun");
		registerSimpleEvent(TRANSITION_START, "onTransitionStart");
		registerSimpleEvent(TRANSITION_CANCEL, "onTransitionCancel");
		registerSimpleEvent(TRANSITION_END, "onTransitionEnd");
		registerDirectEvent("onMouseEnter", ["mouseout", "mouseover"]);
		registerDirectEvent("onMouseLeave", ["mouseout", "mouseover"]);
		registerDirectEvent("onPointerEnter", ["pointerout", "pointerover"]);
		registerDirectEvent("onPointerLeave", ["pointerout", "pointerover"]);
		registerTwoPhaseEvent("onChange", "change click focusin focusout input keydown keyup selectionchange".split(" "));
		registerTwoPhaseEvent("onSelect", "focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(" "));
		registerTwoPhaseEvent("onBeforeInput", [
			"compositionend",
			"keypress",
			"textInput",
			"paste"
		]);
		registerTwoPhaseEvent("onCompositionEnd", "compositionend focusout keydown keypress keyup mousedown".split(" "));
		registerTwoPhaseEvent("onCompositionStart", "compositionstart focusout keydown keypress keyup mousedown".split(" "));
		registerTwoPhaseEvent("onCompositionUpdate", "compositionupdate focusout keydown keypress keyup mousedown".split(" "));
		var mediaEventTypes = "abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(" ");
		var nonDelegatedEvents = new Set("beforetoggle cancel close invalid load scroll scrollend toggle".split(" ").concat(mediaEventTypes));
		function processDispatchQueue(dispatchQueue, eventSystemFlags) {
			eventSystemFlags = 0 !== (eventSystemFlags & 4);
			for (var i = 0; i < dispatchQueue.length; i++) {
				var _dispatchQueue$i = dispatchQueue[i], event = _dispatchQueue$i.event;
				_dispatchQueue$i = _dispatchQueue$i.listeners;
				a: {
					var previousInstance = void 0;
					if (eventSystemFlags) for (var i$jscomp$0 = _dispatchQueue$i.length - 1; 0 <= i$jscomp$0; i$jscomp$0--) {
						var _dispatchListeners$i = _dispatchQueue$i[i$jscomp$0], instance = _dispatchListeners$i.instance, currentTarget = _dispatchListeners$i.currentTarget;
						_dispatchListeners$i = _dispatchListeners$i.listener;
						if (instance !== previousInstance && event.isPropagationStopped()) break a;
						previousInstance = _dispatchListeners$i;
						event.currentTarget = currentTarget;
						try {
							previousInstance(event);
						} catch (error) {
							reportGlobalError(error);
						}
						event.currentTarget = null;
						previousInstance = instance;
					}
					else for (i$jscomp$0 = 0; i$jscomp$0 < _dispatchQueue$i.length; i$jscomp$0++) {
						_dispatchListeners$i = _dispatchQueue$i[i$jscomp$0];
						instance = _dispatchListeners$i.instance;
						currentTarget = _dispatchListeners$i.currentTarget;
						_dispatchListeners$i = _dispatchListeners$i.listener;
						if (instance !== previousInstance && event.isPropagationStopped()) break a;
						previousInstance = _dispatchListeners$i;
						event.currentTarget = currentTarget;
						try {
							previousInstance(event);
						} catch (error) {
							reportGlobalError(error);
						}
						event.currentTarget = null;
						previousInstance = instance;
					}
				}
			}
		}
		function listenToNonDelegatedEvent(domEventName, targetElement) {
			var JSCompiler_inline_result = targetElement[internalEventHandlersKey];
			void 0 === JSCompiler_inline_result && (JSCompiler_inline_result = targetElement[internalEventHandlersKey] = new Set());
			var listenerSetKey = domEventName + "__bubble";
			JSCompiler_inline_result.has(listenerSetKey) || (addTrappedEventListener(targetElement, domEventName, 2, !1), JSCompiler_inline_result.add(listenerSetKey));
		}
		function listenToNativeEvent(domEventName, isCapturePhaseListener, target) {
			var eventSystemFlags = 0;
			isCapturePhaseListener && (eventSystemFlags |= 4);
			addTrappedEventListener(target, domEventName, eventSystemFlags, isCapturePhaseListener);
		}
		var listeningMarker = "_reactListening" + Math.random().toString(36).slice(2);
		function listenToAllSupportedEvents(rootContainerElement) {
			if (!rootContainerElement[listeningMarker]) {
				rootContainerElement[listeningMarker] = !0;
				allNativeEvents.forEach(function(domEventName) {
					"selectionchange" !== domEventName && (nonDelegatedEvents.has(domEventName) || listenToNativeEvent(domEventName, !1, rootContainerElement), listenToNativeEvent(domEventName, !0, rootContainerElement));
				});
				var ownerDocument = 9 === rootContainerElement.nodeType ? rootContainerElement : rootContainerElement.ownerDocument;
				null === ownerDocument || ownerDocument[listeningMarker] || (ownerDocument[listeningMarker] = !0, listenToNativeEvent("selectionchange", !1, ownerDocument));
			}
		}
		function addTrappedEventListener(targetContainer, domEventName, eventSystemFlags, isCapturePhaseListener) {
			switch (getEventPriority(domEventName)) {
				case 2:
					var listenerWrapper = dispatchDiscreteEvent;
					break;
				case 8:
					listenerWrapper = dispatchContinuousEvent;
					break;
				default: listenerWrapper = dispatchEvent;
			}
			eventSystemFlags = listenerWrapper.bind(null, domEventName, eventSystemFlags, targetContainer);
			listenerWrapper = void 0;
			!passiveBrowserEventsSupported || "touchstart" !== domEventName && "touchmove" !== domEventName && "wheel" !== domEventName || (listenerWrapper = !0);
			isCapturePhaseListener ? void 0 !== listenerWrapper ? targetContainer.addEventListener(domEventName, eventSystemFlags, {
				capture: !0,
				passive: listenerWrapper
			}) : targetContainer.addEventListener(domEventName, eventSystemFlags, !0) : void 0 !== listenerWrapper ? targetContainer.addEventListener(domEventName, eventSystemFlags, { passive: listenerWrapper }) : targetContainer.addEventListener(domEventName, eventSystemFlags, !1);
		}
		function dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, targetInst$jscomp$0, targetContainer) {
			var ancestorInst = targetInst$jscomp$0;
			if (0 === (eventSystemFlags & 1) && 0 === (eventSystemFlags & 2) && null !== targetInst$jscomp$0) a: for (;;) {
				if (null === targetInst$jscomp$0) return;
				var nodeTag = targetInst$jscomp$0.tag;
				if (3 === nodeTag || 4 === nodeTag) {
					var container = targetInst$jscomp$0.stateNode.containerInfo;
					if (container === targetContainer) break;
					if (4 === nodeTag) for (nodeTag = targetInst$jscomp$0.return; null !== nodeTag;) {
						var grandTag = nodeTag.tag;
						if ((3 === grandTag || 4 === grandTag) && nodeTag.stateNode.containerInfo === targetContainer) return;
						nodeTag = nodeTag.return;
					}
					for (; null !== container;) {
						nodeTag = getClosestInstanceFromNode(container);
						if (null === nodeTag) return;
						grandTag = nodeTag.tag;
						if (5 === grandTag || 6 === grandTag || 26 === grandTag || 27 === grandTag) {
							targetInst$jscomp$0 = ancestorInst = nodeTag;
							continue a;
						}
						container = container.parentNode;
					}
				}
				targetInst$jscomp$0 = targetInst$jscomp$0.return;
			}
			batchedUpdates$1(function() {
				var targetInst = ancestorInst, nativeEventTarget = getEventTarget(nativeEvent), dispatchQueue = [];
				a: {
					var reactName = topLevelEventsToReactNames.get(domEventName);
					if (void 0 !== reactName) {
						var SyntheticEventCtor = SyntheticEvent, reactEventType = domEventName;
						switch (domEventName) {
							case "keypress": if (0 === getEventCharCode(nativeEvent)) break a;
							case "keydown":
							case "keyup":
								SyntheticEventCtor = SyntheticKeyboardEvent;
								break;
							case "focusin":
								reactEventType = "focus";
								SyntheticEventCtor = SyntheticFocusEvent;
								break;
							case "focusout":
								reactEventType = "blur";
								SyntheticEventCtor = SyntheticFocusEvent;
								break;
							case "beforeblur":
							case "afterblur":
								SyntheticEventCtor = SyntheticFocusEvent;
								break;
							case "click": if (2 === nativeEvent.button) break a;
							case "auxclick":
							case "dblclick":
							case "mousedown":
							case "mousemove":
							case "mouseup":
							case "mouseout":
							case "mouseover":
							case "contextmenu":
								SyntheticEventCtor = SyntheticMouseEvent;
								break;
							case "drag":
							case "dragend":
							case "dragenter":
							case "dragexit":
							case "dragleave":
							case "dragover":
							case "dragstart":
							case "drop":
								SyntheticEventCtor = SyntheticDragEvent;
								break;
							case "touchcancel":
							case "touchend":
							case "touchmove":
							case "touchstart":
								SyntheticEventCtor = SyntheticTouchEvent;
								break;
							case ANIMATION_END:
							case ANIMATION_ITERATION:
							case ANIMATION_START:
								SyntheticEventCtor = SyntheticAnimationEvent;
								break;
							case TRANSITION_END:
								SyntheticEventCtor = SyntheticTransitionEvent;
								break;
							case "scroll":
							case "scrollend":
								SyntheticEventCtor = SyntheticUIEvent;
								break;
							case "wheel":
								SyntheticEventCtor = SyntheticWheelEvent;
								break;
							case "copy":
							case "cut":
							case "paste":
								SyntheticEventCtor = SyntheticClipboardEvent;
								break;
							case "gotpointercapture":
							case "lostpointercapture":
							case "pointercancel":
							case "pointerdown":
							case "pointermove":
							case "pointerout":
							case "pointerover":
							case "pointerup":
								SyntheticEventCtor = SyntheticPointerEvent;
								break;
							case "submit":
								SyntheticEventCtor = SyntheticSubmitEvent;
								break;
							case "toggle":
							case "beforetoggle": SyntheticEventCtor = SyntheticToggleEvent;
						}
						var inCapturePhase = 0 !== (eventSystemFlags & 4), accumulateTargetOnly = !inCapturePhase && ("scroll" === domEventName || "scrollend" === domEventName), reactEventName = inCapturePhase ? null !== reactName ? reactName + "Capture" : null : reactName;
						inCapturePhase = [];
						for (var instance = targetInst, lastHostComponent; null !== instance;) {
							var _instance = instance;
							lastHostComponent = _instance.stateNode;
							_instance = _instance.tag;
							5 !== _instance && 26 !== _instance && 27 !== _instance || null === lastHostComponent || null === reactEventName || (_instance = getListener(instance, reactEventName), null != _instance && inCapturePhase.push(createDispatchListener(instance, _instance, lastHostComponent)));
							if (accumulateTargetOnly) break;
							instance = instance.return;
						}
						0 < inCapturePhase.length && (reactName = new SyntheticEventCtor(reactName, reactEventType, null, nativeEvent, nativeEventTarget), dispatchQueue.push({
							event: reactName,
							listeners: inCapturePhase
						}));
					}
				}
				if (0 === (eventSystemFlags & 7)) {
					a: {
						SyntheticEventCtor = "mouseover" === domEventName || "pointerover" === domEventName;
						reactName = "mouseout" === domEventName || "pointerout" === domEventName;
						if (SyntheticEventCtor && nativeEvent !== currentReplayingEvent && (reactEventType = nativeEvent.relatedTarget || nativeEvent.fromElement) && (getClosestInstanceFromNode(reactEventType) || reactEventType[internalContainerInstanceKey])) break a;
						if (reactName || SyntheticEventCtor) {
							reactEventType = nativeEventTarget.window === nativeEventTarget ? nativeEventTarget : (SyntheticEventCtor = nativeEventTarget.ownerDocument) ? SyntheticEventCtor.defaultView || SyntheticEventCtor.parentWindow : window;
							if (reactName) {
								if (SyntheticEventCtor = nativeEvent.relatedTarget || nativeEvent.toElement, reactName = targetInst, SyntheticEventCtor = SyntheticEventCtor ? getClosestInstanceFromNode(SyntheticEventCtor) : null, null !== SyntheticEventCtor && (accumulateTargetOnly = getNearestMountedFiber(SyntheticEventCtor), inCapturePhase = SyntheticEventCtor.tag, SyntheticEventCtor !== accumulateTargetOnly || 5 !== inCapturePhase && 27 !== inCapturePhase && 6 !== inCapturePhase)) SyntheticEventCtor = null;
							} else reactName = null, SyntheticEventCtor = targetInst;
							if (reactName !== SyntheticEventCtor) {
								inCapturePhase = SyntheticMouseEvent;
								_instance = "onMouseLeave";
								reactEventName = "onMouseEnter";
								instance = "mouse";
								if ("pointerout" === domEventName || "pointerover" === domEventName) inCapturePhase = SyntheticPointerEvent, _instance = "onPointerLeave", reactEventName = "onPointerEnter", instance = "pointer";
								accumulateTargetOnly = null == reactName ? reactEventType : getNodeFromInstance(reactName);
								lastHostComponent = null == SyntheticEventCtor ? reactEventType : getNodeFromInstance(SyntheticEventCtor);
								reactEventType = new inCapturePhase(_instance, instance + "leave", reactName, nativeEvent, nativeEventTarget);
								reactEventType.target = accumulateTargetOnly;
								reactEventType.relatedTarget = lastHostComponent;
								_instance = null;
								getClosestInstanceFromNode(nativeEventTarget) === targetInst && (inCapturePhase = new inCapturePhase(reactEventName, instance + "enter", SyntheticEventCtor, nativeEvent, nativeEventTarget), inCapturePhase.target = lastHostComponent, inCapturePhase.relatedTarget = accumulateTargetOnly, _instance = inCapturePhase);
								accumulateTargetOnly = _instance;
								inCapturePhase = reactName && SyntheticEventCtor ? getLowestCommonAncestor(reactName, SyntheticEventCtor, getParent) : null;
								null !== reactName && accumulateEnterLeaveListenersForEvent(dispatchQueue, reactEventType, reactName, inCapturePhase, !1);
								null !== SyntheticEventCtor && null !== accumulateTargetOnly && accumulateEnterLeaveListenersForEvent(dispatchQueue, accumulateTargetOnly, SyntheticEventCtor, inCapturePhase, !0);
							}
						}
					}
					a: {
						reactName = targetInst ? getNodeFromInstance(targetInst) : window;
						SyntheticEventCtor = reactName.nodeName && reactName.nodeName.toLowerCase();
						if ("select" === SyntheticEventCtor || "input" === SyntheticEventCtor && "file" === reactName.type) var getTargetInstFunc = getTargetInstForChangeEvent;
						else if (isTextInputElement(reactName)) if (isInputEventSupported) getTargetInstFunc = getTargetInstForInputOrChangeEvent;
						else {
							getTargetInstFunc = getTargetInstForInputEventPolyfill;
							var handleEventFunc = handleEventsForInputEventPolyfill;
						}
						else SyntheticEventCtor = reactName.nodeName, !SyntheticEventCtor || "input" !== SyntheticEventCtor.toLowerCase() || "checkbox" !== reactName.type && "radio" !== reactName.type ? targetInst && isCustomElement(targetInst.elementType) && (getTargetInstFunc = getTargetInstForChangeEvent) : getTargetInstFunc = getTargetInstForClickEvent;
						if (getTargetInstFunc && (getTargetInstFunc = getTargetInstFunc(domEventName, targetInst))) {
							createAndAccumulateChangeEvent(dispatchQueue, getTargetInstFunc, nativeEvent, nativeEventTarget);
							break a;
						}
						handleEventFunc && handleEventFunc(domEventName, reactName, targetInst);
					}
					handleEventFunc = targetInst ? getNodeFromInstance(targetInst) : window;
					switch (domEventName) {
						case "focusin":
							if (isTextInputElement(handleEventFunc) || "true" === handleEventFunc.contentEditable) activeElement = handleEventFunc, activeElementInst = targetInst, lastSelection = null;
							break;
						case "focusout":
							lastSelection = activeElementInst = activeElement = null;
							break;
						case "mousedown":
							mouseDown = !0;
							break;
						case "contextmenu":
						case "mouseup":
						case "dragend":
							mouseDown = !1;
							constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget);
							break;
						case "selectionchange": if (skipSelectionChangeEvent) break;
						case "keydown":
						case "keyup": constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget);
					}
					var fallbackData;
					if (canUseCompositionEvent) b: {
						switch (domEventName) {
							case "compositionstart":
								var eventType = "onCompositionStart";
								break b;
							case "compositionend":
								eventType = "onCompositionEnd";
								break b;
							case "compositionupdate":
								eventType = "onCompositionUpdate";
								break b;
						}
						eventType = void 0;
					}
					else isComposing ? isFallbackCompositionEnd(domEventName, nativeEvent) && (eventType = "onCompositionEnd") : "keydown" === domEventName && 229 === nativeEvent.keyCode && (eventType = "onCompositionStart");
					eventType && (useFallbackCompositionData && "ko" !== nativeEvent.locale && (isComposing || "onCompositionStart" !== eventType ? "onCompositionEnd" === eventType && isComposing && (fallbackData = getData()) : (root = nativeEventTarget, startText = "value" in root ? root.value : root.textContent, isComposing = !0)), handleEventFunc = accumulateTwoPhaseListeners(targetInst, eventType), 0 < handleEventFunc.length && (eventType = new SyntheticCompositionEvent(eventType, domEventName, null, nativeEvent, nativeEventTarget), dispatchQueue.push({
						event: eventType,
						listeners: handleEventFunc
					}), fallbackData ? eventType.data = fallbackData : (fallbackData = getDataFromCustomEvent(nativeEvent), null !== fallbackData && (eventType.data = fallbackData))));
					if (fallbackData = canUseTextInputEvent ? getNativeBeforeInputChars(domEventName, nativeEvent) : getFallbackBeforeInputChars(domEventName, nativeEvent)) eventType = accumulateTwoPhaseListeners(targetInst, "onBeforeInput"), 0 < eventType.length && (handleEventFunc = new SyntheticCompositionEvent("onBeforeInput", "beforeinput", null, nativeEvent, nativeEventTarget), dispatchQueue.push({
						event: handleEventFunc,
						listeners: eventType
					}), handleEventFunc.data = fallbackData);
					extractEvents$1(dispatchQueue, domEventName, targetInst, nativeEvent, nativeEventTarget);
				}
				processDispatchQueue(dispatchQueue, eventSystemFlags);
			});
		}
		function createDispatchListener(instance, listener, currentTarget) {
			return {
				instance,
				listener,
				currentTarget
			};
		}
		function accumulateTwoPhaseListeners(targetFiber, reactName) {
			for (var captureName = reactName + "Capture", listeners = []; null !== targetFiber;) {
				var _instance2 = targetFiber, stateNode = _instance2.stateNode;
				_instance2 = _instance2.tag;
				5 !== _instance2 && 26 !== _instance2 && 27 !== _instance2 || null === stateNode || (_instance2 = getListener(targetFiber, captureName), null != _instance2 && listeners.unshift(createDispatchListener(targetFiber, _instance2, stateNode)), _instance2 = getListener(targetFiber, reactName), null != _instance2 && listeners.push(createDispatchListener(targetFiber, _instance2, stateNode)));
				if (3 === targetFiber.tag) return listeners;
				targetFiber = targetFiber.return;
			}
			return [];
		}
		function getParent(inst) {
			if (null === inst) return null;
			do
				inst = inst.return;
			while (inst && 5 !== inst.tag && 27 !== inst.tag);
			return inst ? inst : null;
		}
		function accumulateEnterLeaveListenersForEvent(dispatchQueue, event, target, common, inCapturePhase) {
			for (var registrationName = event._reactName, listeners = []; null !== target && target !== common;) {
				var _instance3 = target, alternate = _instance3.alternate, stateNode = _instance3.stateNode;
				_instance3 = _instance3.tag;
				if (null !== alternate && alternate === common) break;
				5 !== _instance3 && 26 !== _instance3 && 27 !== _instance3 || null === stateNode || (alternate = stateNode, inCapturePhase ? (stateNode = getListener(target, registrationName), null != stateNode && listeners.unshift(createDispatchListener(target, stateNode, alternate))) : inCapturePhase || (stateNode = getListener(target, registrationName), null != stateNode && listeners.push(createDispatchListener(target, stateNode, alternate))));
				target = target.return;
			}
			0 !== listeners.length && dispatchQueue.push({
				event,
				listeners
			});
		}
		var NORMALIZE_NEWLINES_REGEX = /\r\n?/g;
		var NORMALIZE_NULL_AND_REPLACEMENT_REGEX = /\u0000|\uFFFD/g;
		function normalizeMarkupForTextOrAttribute(markup) {
			return ("string" === typeof markup ? markup : "" + markup).replace(NORMALIZE_NEWLINES_REGEX, "\n").replace(NORMALIZE_NULL_AND_REPLACEMENT_REGEX, "");
		}
		function checkForUnmatchedText(serverText, clientText) {
			clientText = normalizeMarkupForTextOrAttribute(clientText);
			return normalizeMarkupForTextOrAttribute(serverText) === clientText ? !0 : !1;
		}
		function setProp(domElement, tag, key, value, props, prevValue) {
			switch (key) {
				case "children":
					if ("string" === typeof value) "body" === tag || "textarea" === tag && "" === value || setTextContent(domElement, value);
					else if ("number" === typeof value || "bigint" === typeof value) "body" !== tag && setTextContent(domElement, "" + value);
					else return;
					break;
				case "className":
					setValueForKnownAttribute(domElement, "class", value);
					break;
				case "tabIndex":
					setValueForKnownAttribute(domElement, "tabindex", value);
					break;
				case "dir":
				case "role":
				case "viewBox":
				case "width":
				case "height":
					setValueForKnownAttribute(domElement, key, value);
					break;
				case "style":
					setValueForStyles(domElement, value, prevValue);
					return;
				case "data": if ("object" !== tag) {
					setValueForKnownAttribute(domElement, "data", value);
					break;
				}
				case "src":
				case "href":
					if ("" === value && ("a" !== tag || "href" !== key)) {
						domElement.removeAttribute(key);
						break;
					}
					if (null == value || "function" === typeof value || "symbol" === typeof value || "boolean" === typeof value) {
						domElement.removeAttribute(key);
						break;
					}
					value = sanitizeURL(value);
					domElement.setAttribute(key, value);
					break;
				case "action":
				case "formAction":
					if ("function" === typeof value) {
						domElement.setAttribute(key, "javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')");
						break;
					} else "function" === typeof prevValue && ("formAction" === key ? ("input" !== tag && setProp(domElement, tag, "name", props.name, props, null), setProp(domElement, tag, "formEncType", props.formEncType, props, null), setProp(domElement, tag, "formMethod", props.formMethod, props, null), setProp(domElement, tag, "formTarget", props.formTarget, props, null)) : (setProp(domElement, tag, "encType", props.encType, props, null), setProp(domElement, tag, "method", props.method, props, null), setProp(domElement, tag, "target", props.target, props, null)));
					if (null == value || "symbol" === typeof value || "boolean" === typeof value) {
						domElement.removeAttribute(key);
						break;
					}
					value = sanitizeURL(value);
					domElement.setAttribute(key, value);
					break;
				case "onClick":
					null != value && (domElement.onclick = noop$1);
					return;
				case "onScroll":
					null != value && listenToNonDelegatedEvent("scroll", domElement);
					return;
				case "onScrollEnd":
					null != value && listenToNonDelegatedEvent("scrollend", domElement);
					return;
				case "dangerouslySetInnerHTML":
					if (null != value) {
						if ("object" !== typeof value || !("__html" in value)) throw Error(formatProdErrorMessage(61));
						key = value.__html;
						if (null != key) {
							if (null != props.children) throw Error(formatProdErrorMessage(60));
							(null != prevValue ? prevValue.__html : void 0) !== key && (domElement.innerHTML = key);
						}
					}
					break;
				case "multiple":
					domElement.multiple = value && "function" !== typeof value && "symbol" !== typeof value;
					break;
				case "muted":
					domElement.muted = value && "function" !== typeof value && "symbol" !== typeof value;
					break;
				case "suppressContentEditableWarning":
				case "suppressHydrationWarning":
				case "defaultValue":
				case "defaultChecked":
				case "innerHTML":
				case "ref": break;
				case "autoFocus": break;
				case "xlinkHref":
					if (null == value || "function" === typeof value || "boolean" === typeof value || "symbol" === typeof value) {
						domElement.removeAttribute("xlink:href");
						break;
					}
					key = sanitizeURL(value);
					domElement.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", key);
					break;
				case "contentEditable":
				case "spellCheck":
				case "draggable":
				case "value":
				case "autoReverse":
				case "externalResourcesRequired":
				case "focusable":
				case "preserveAlpha":
					null != value && "function" !== typeof value && "symbol" !== typeof value ? domElement.setAttribute(key, value) : domElement.removeAttribute(key);
					break;
				case "inert":
				case "allowFullScreen":
				case "async":
				case "autoPlay":
				case "controls":
				case "credentialless":
				case "default":
				case "defer":
				case "disabled":
				case "disablePictureInPicture":
				case "disableRemotePlayback":
				case "formNoValidate":
				case "hidden":
				case "loop":
				case "noModule":
				case "noValidate":
				case "open":
				case "playsInline":
				case "readOnly":
				case "required":
				case "reversed":
				case "scoped":
				case "seamless":
				case "itemScope":
					value && "function" !== typeof value && "symbol" !== typeof value ? domElement.setAttribute(key, "") : domElement.removeAttribute(key);
					break;
				case "capture":
				case "download":
					!0 === value ? domElement.setAttribute(key, "") : !1 !== value && null != value && "function" !== typeof value && "symbol" !== typeof value ? domElement.setAttribute(key, value) : domElement.removeAttribute(key);
					break;
				case "cols":
				case "rows":
				case "size":
				case "span":
					null != value && "function" !== typeof value && "symbol" !== typeof value && !isNaN(value) && 1 <= value ? domElement.setAttribute(key, value) : domElement.removeAttribute(key);
					break;
				case "rowSpan":
				case "start":
					null == value || "function" === typeof value || "symbol" === typeof value || isNaN(value) ? domElement.removeAttribute(key) : domElement.setAttribute(key, value);
					break;
				case "popover":
					listenToNonDelegatedEvent("beforetoggle", domElement);
					listenToNonDelegatedEvent("toggle", domElement);
					setValueForAttribute(domElement, "popover", value);
					break;
				case "xlinkActuate":
					setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:actuate", value);
					break;
				case "xlinkArcrole":
					setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:arcrole", value);
					break;
				case "xlinkRole":
					setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:role", value);
					break;
				case "xlinkShow":
					setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:show", value);
					break;
				case "xlinkTitle":
					setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:title", value);
					break;
				case "xlinkType":
					setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:type", value);
					break;
				case "xmlBase":
					setValueForNamespacedAttribute(domElement, "http://www.w3.org/XML/1998/namespace", "xml:base", value);
					break;
				case "xmlLang":
					setValueForNamespacedAttribute(domElement, "http://www.w3.org/XML/1998/namespace", "xml:lang", value);
					break;
				case "xmlSpace":
					setValueForNamespacedAttribute(domElement, "http://www.w3.org/XML/1998/namespace", "xml:space", value);
					break;
				case "is":
					setValueForAttribute(domElement, "is", value);
					break;
				case "innerText":
				case "textContent": return;
				default: if (!(2 < key.length) || "o" !== key[0] && "O" !== key[0] || "n" !== key[1] && "N" !== key[1]) key = aliases.get(key) || key, setValueForAttribute(domElement, key, value);
				else return;
			}
			viewTransitionMutationContext = !0;
		}
		function setPropOnCustomElement(domElement, tag, key, value, props, prevValue) {
			switch (key) {
				case "style":
					setValueForStyles(domElement, value, prevValue);
					return;
				case "dangerouslySetInnerHTML":
					if (null != value) {
						if ("object" !== typeof value || !("__html" in value)) throw Error(formatProdErrorMessage(61));
						key = value.__html;
						if (null != key) {
							if (null != props.children) throw Error(formatProdErrorMessage(60));
							(null != prevValue ? prevValue.__html : void 0) !== key && (domElement.innerHTML = key);
						}
					}
					break;
				case "children":
					if ("string" === typeof value) setTextContent(domElement, value);
					else if ("number" === typeof value || "bigint" === typeof value) setTextContent(domElement, "" + value);
					else return;
					break;
				case "onScroll":
					null != value && listenToNonDelegatedEvent("scroll", domElement);
					return;
				case "onScrollEnd":
					null != value && listenToNonDelegatedEvent("scrollend", domElement);
					return;
				case "onClick":
					null != value && (domElement.onclick = noop$1);
					return;
				case "suppressContentEditableWarning":
				case "suppressHydrationWarning":
				case "innerHTML":
				case "ref": return;
				case "innerText":
				case "textContent": return;
				default:
					if (!registrationNameDependencies.hasOwnProperty(key)) a: {
						if ("o" === key[0] && "n" === key[1] && (props = key.endsWith("Capture"), prevValue = key.slice(2, props ? key.length - 7 : void 0), tag = domElement[internalPropsKey] || null, tag = null != tag ? tag[key] : null, "function" === typeof tag && domElement.removeEventListener(prevValue, tag, props), "function" === typeof value)) {
							"function" !== typeof tag && null !== tag && (key in domElement ? domElement[key] = null : domElement.hasAttribute(key) && domElement.removeAttribute(key));
							domElement.addEventListener(prevValue, value, props);
							break a;
						}
						viewTransitionMutationContext = !0;
						key in domElement ? domElement[key] = value : !0 === value ? domElement.setAttribute(key, "") : setValueForAttribute(domElement, key, value);
					}
					return;
			}
			viewTransitionMutationContext = !0;
		}
		function setInitialProperties(domElement, tag, props) {
			switch (tag) {
				case "div":
				case "span":
				case "svg":
				case "path":
				case "a":
				case "g":
				case "p":
				case "li": break;
				case "img":
					listenToNonDelegatedEvent("error", domElement);
					listenToNonDelegatedEvent("load", domElement);
					var hasSrc = !1, hasSrcSet = !1, propKey;
					for (propKey in props) if (props.hasOwnProperty(propKey)) {
						var propValue = props[propKey];
						if (null != propValue) switch (propKey) {
							case "src":
								hasSrc = !0;
								break;
							case "srcSet":
								hasSrcSet = !0;
								break;
							case "children":
							case "dangerouslySetInnerHTML": throw Error(formatProdErrorMessage(137, tag));
							default: setProp(domElement, tag, propKey, propValue, props, null);
						}
					}
					hasSrcSet && setProp(domElement, tag, "srcSet", props.srcSet, props, null);
					hasSrc && setProp(domElement, tag, "src", props.src, props, null);
					return;
				case "input":
					listenToNonDelegatedEvent("invalid", domElement);
					var defaultValue = propKey = propValue = hasSrcSet = null, checked = null, defaultChecked = null;
					for (hasSrc in props) if (props.hasOwnProperty(hasSrc)) {
						var propValue$204 = props[hasSrc];
						if (null != propValue$204) switch (hasSrc) {
							case "name":
								hasSrcSet = propValue$204;
								break;
							case "type":
								propValue = propValue$204;
								break;
							case "checked":
								checked = propValue$204;
								break;
							case "defaultChecked":
								defaultChecked = propValue$204;
								break;
							case "value":
								propKey = propValue$204;
								break;
							case "defaultValue":
								defaultValue = propValue$204;
								break;
							case "children":
							case "dangerouslySetInnerHTML":
								if (null != propValue$204) throw Error(formatProdErrorMessage(137, tag));
								break;
							default: setProp(domElement, tag, hasSrc, propValue$204, props, null);
						}
					}
					initInput(domElement, propKey, defaultValue, checked, defaultChecked, propValue, hasSrcSet, !1);
					return;
				case "select":
					listenToNonDelegatedEvent("invalid", domElement);
					hasSrc = propValue = propKey = null;
					for (hasSrcSet in props) if (props.hasOwnProperty(hasSrcSet) && (defaultValue = props[hasSrcSet], null != defaultValue)) switch (hasSrcSet) {
						case "value":
							propKey = defaultValue;
							break;
						case "defaultValue":
							propValue = defaultValue;
							break;
						case "multiple": hasSrc = defaultValue;
						default: setProp(domElement, tag, hasSrcSet, defaultValue, props, null);
					}
					tag = propKey;
					props = propValue;
					domElement.multiple = !!hasSrc;
					null != tag ? updateOptions(domElement, !!hasSrc, tag, !1) : null != props && updateOptions(domElement, !!hasSrc, props, !0);
					return;
				case "textarea":
					listenToNonDelegatedEvent("invalid", domElement);
					propKey = hasSrcSet = hasSrc = null;
					for (propValue in props) if (props.hasOwnProperty(propValue) && (defaultValue = props[propValue], null != defaultValue)) switch (propValue) {
						case "value":
							hasSrc = defaultValue;
							break;
						case "defaultValue":
							hasSrcSet = defaultValue;
							break;
						case "children":
							propKey = defaultValue;
							break;
						case "dangerouslySetInnerHTML":
							if (null != defaultValue) throw Error(formatProdErrorMessage(91));
							break;
						default: setProp(domElement, tag, propValue, defaultValue, props, null);
					}
					initTextarea(domElement, hasSrc, hasSrcSet, propKey);
					return;
				case "option":
					for (checked in props) if (props.hasOwnProperty(checked) && (hasSrc = props[checked], null != hasSrc)) switch (checked) {
						case "selected":
							domElement.selected = hasSrc && "function" !== typeof hasSrc && "symbol" !== typeof hasSrc;
							break;
						default: setProp(domElement, tag, checked, hasSrc, props, null);
					}
					return;
				case "dialog":
					listenToNonDelegatedEvent("beforetoggle", domElement);
					listenToNonDelegatedEvent("toggle", domElement);
					listenToNonDelegatedEvent("cancel", domElement);
					listenToNonDelegatedEvent("close", domElement);
					break;
				case "iframe":
				case "object":
					listenToNonDelegatedEvent("load", domElement);
					break;
				case "video":
				case "audio":
					for (hasSrc = 0; hasSrc < mediaEventTypes.length; hasSrc++) listenToNonDelegatedEvent(mediaEventTypes[hasSrc], domElement);
					break;
				case "image":
					listenToNonDelegatedEvent("error", domElement);
					listenToNonDelegatedEvent("load", domElement);
					break;
				case "details":
					listenToNonDelegatedEvent("toggle", domElement);
					break;
				case "embed":
				case "source":
				case "link": listenToNonDelegatedEvent("error", domElement), listenToNonDelegatedEvent("load", domElement);
				case "area":
				case "base":
				case "br":
				case "col":
				case "hr":
				case "keygen":
				case "meta":
				case "param":
				case "track":
				case "wbr":
				case "menuitem":
					for (defaultChecked in props) if (props.hasOwnProperty(defaultChecked) && (hasSrc = props[defaultChecked], null != hasSrc)) switch (defaultChecked) {
						case "children":
						case "dangerouslySetInnerHTML": throw Error(formatProdErrorMessage(137, tag));
						default: setProp(domElement, tag, defaultChecked, hasSrc, props, null);
					}
					return;
				default: if (isCustomElement(tag)) {
					for (propValue$204 in props) props.hasOwnProperty(propValue$204) && (hasSrc = props[propValue$204], void 0 !== hasSrc && setPropOnCustomElement(domElement, tag, propValue$204, hasSrc, props, void 0));
					return;
				}
			}
			for (defaultValue in props) props.hasOwnProperty(defaultValue) && (hasSrc = props[defaultValue], null != hasSrc && setProp(domElement, tag, defaultValue, hasSrc, props, null));
		}
		var emptyProps = {};
		function updateProperties(domElement, tag, lastProps, nextProps) {
			switch (tag) {
				case "div":
				case "span":
				case "svg":
				case "path":
				case "a":
				case "g":
				case "p":
				case "li": break;
				case "input":
					var name = null, type = null, value = null, defaultValue = null, lastDefaultValue = null, checked = null, defaultChecked = null;
					for (propKey in lastProps) {
						var lastProp = lastProps[propKey];
						if (lastProps.hasOwnProperty(propKey) && null != lastProp) switch (propKey) {
							case "checked": break;
							case "value": break;
							case "defaultValue": lastDefaultValue = lastProp;
							default: nextProps.hasOwnProperty(propKey) || setProp(domElement, tag, propKey, null, nextProps, lastProp);
						}
					}
					for (var propKey$221 in nextProps) {
						var propKey = nextProps[propKey$221];
						lastProp = lastProps[propKey$221];
						if (nextProps.hasOwnProperty(propKey$221) && (null != propKey || null != lastProp)) switch (propKey$221) {
							case "type":
								propKey !== lastProp && (viewTransitionMutationContext = !0);
								type = propKey;
								break;
							case "name":
								propKey !== lastProp && (viewTransitionMutationContext = !0);
								name = propKey;
								break;
							case "checked":
								propKey !== lastProp && (viewTransitionMutationContext = !0);
								checked = propKey;
								break;
							case "defaultChecked":
								propKey !== lastProp && (viewTransitionMutationContext = !0);
								defaultChecked = propKey;
								break;
							case "value":
								propKey !== lastProp && (viewTransitionMutationContext = !0);
								value = propKey;
								break;
							case "defaultValue":
								propKey !== lastProp && (viewTransitionMutationContext = !0);
								defaultValue = propKey;
								break;
							case "children":
							case "dangerouslySetInnerHTML":
								if (null != propKey) throw Error(formatProdErrorMessage(137, tag));
								break;
							default: propKey !== lastProp && setProp(domElement, tag, propKey$221, propKey, nextProps, lastProp);
						}
					}
					updateInput(domElement, value, defaultValue, lastDefaultValue, checked, defaultChecked, type, name);
					return;
				case "select":
					propKey = value = defaultValue = propKey$221 = null;
					for (type in lastProps) if (lastDefaultValue = lastProps[type], lastProps.hasOwnProperty(type) && null != lastDefaultValue) switch (type) {
						case "value": break;
						case "multiple": propKey = lastDefaultValue;
						default: nextProps.hasOwnProperty(type) || setProp(domElement, tag, type, null, nextProps, lastDefaultValue);
					}
					for (name in nextProps) if (type = nextProps[name], lastDefaultValue = lastProps[name], nextProps.hasOwnProperty(name) && (null != type || null != lastDefaultValue)) switch (name) {
						case "value":
							type !== lastDefaultValue && (viewTransitionMutationContext = !0);
							propKey$221 = type;
							break;
						case "defaultValue":
							type !== lastDefaultValue && (viewTransitionMutationContext = !0);
							defaultValue = type;
							break;
						case "multiple": type !== lastDefaultValue && (viewTransitionMutationContext = !0), value = type;
						default: type !== lastDefaultValue && setProp(domElement, tag, name, type, nextProps, lastDefaultValue);
					}
					tag = defaultValue;
					lastProps = value;
					nextProps = propKey;
					null != propKey$221 ? updateOptions(domElement, !!lastProps, propKey$221, !1) : !!nextProps !== !!lastProps && (null != tag ? updateOptions(domElement, !!lastProps, tag, !0) : updateOptions(domElement, !!lastProps, lastProps ? [] : "", !1));
					return;
				case "textarea":
					propKey = propKey$221 = null;
					for (defaultValue in lastProps) if (name = lastProps[defaultValue], lastProps.hasOwnProperty(defaultValue) && null != name && !nextProps.hasOwnProperty(defaultValue)) switch (defaultValue) {
						case "value": break;
						case "children": break;
						default: setProp(domElement, tag, defaultValue, null, nextProps, name);
					}
					for (value in nextProps) if (name = nextProps[value], type = lastProps[value], nextProps.hasOwnProperty(value) && (null != name || null != type)) switch (value) {
						case "value":
							name !== type && (viewTransitionMutationContext = !0);
							propKey$221 = name;
							break;
						case "defaultValue":
							name !== type && (viewTransitionMutationContext = !0);
							propKey = name;
							break;
						case "children": break;
						case "dangerouslySetInnerHTML":
							if (null != name) throw Error(formatProdErrorMessage(91));
							break;
						default: name !== type && setProp(domElement, tag, value, name, nextProps, type);
					}
					updateTextarea(domElement, propKey$221, propKey);
					return;
				case "option":
					for (var propKey$237 in lastProps) if (propKey$221 = lastProps[propKey$237], lastProps.hasOwnProperty(propKey$237) && null != propKey$221 && !nextProps.hasOwnProperty(propKey$237)) switch (propKey$237) {
						case "selected":
							domElement.selected = !1;
							break;
						default: setProp(domElement, tag, propKey$237, null, nextProps, propKey$221);
					}
					for (lastDefaultValue in nextProps) if (propKey$221 = nextProps[lastDefaultValue], propKey = lastProps[lastDefaultValue], nextProps.hasOwnProperty(lastDefaultValue) && propKey$221 !== propKey && (null != propKey$221 || null != propKey)) switch (lastDefaultValue) {
						case "selected":
							propKey$221 !== propKey && (viewTransitionMutationContext = !0);
							domElement.selected = propKey$221 && "function" !== typeof propKey$221 && "symbol" !== typeof propKey$221;
							break;
						default: setProp(domElement, tag, lastDefaultValue, propKey$221, nextProps, propKey);
					}
					return;
				case "img":
				case "link":
				case "area":
				case "base":
				case "br":
				case "col":
				case "embed":
				case "hr":
				case "keygen":
				case "meta":
				case "param":
				case "source":
				case "track":
				case "wbr":
				case "menuitem":
					for (var propKey$242 in lastProps) propKey$221 = lastProps[propKey$242], lastProps.hasOwnProperty(propKey$242) && null != propKey$221 && !nextProps.hasOwnProperty(propKey$242) && setProp(domElement, tag, propKey$242, null, nextProps, propKey$221);
					for (checked in nextProps) if (propKey$221 = nextProps[checked], propKey = lastProps[checked], nextProps.hasOwnProperty(checked) && propKey$221 !== propKey && (null != propKey$221 || null != propKey)) switch (checked) {
						case "children":
						case "dangerouslySetInnerHTML":
							if (null != propKey$221) throw Error(formatProdErrorMessage(137, tag));
							break;
						default: setProp(domElement, tag, checked, propKey$221, nextProps, propKey);
					}
					return;
				default: if (isCustomElement(tag)) {
					for (var propKey$247 in lastProps) propKey$221 = lastProps[propKey$247], lastProps.hasOwnProperty(propKey$247) && void 0 !== propKey$221 && !nextProps.hasOwnProperty(propKey$247) && setPropOnCustomElement(domElement, tag, propKey$247, void 0, nextProps, propKey$221);
					for (defaultChecked in nextProps) propKey$221 = nextProps[defaultChecked], propKey = lastProps[defaultChecked], !nextProps.hasOwnProperty(defaultChecked) || propKey$221 === propKey || void 0 === propKey$221 && void 0 === propKey || setPropOnCustomElement(domElement, tag, defaultChecked, propKey$221, nextProps, propKey);
					return;
				}
			}
			for (var propKey$252 in lastProps) propKey$221 = lastProps[propKey$252], lastProps.hasOwnProperty(propKey$252) && null != propKey$221 && !nextProps.hasOwnProperty(propKey$252) && setProp(domElement, tag, propKey$252, null, nextProps, propKey$221);
			for (lastProp in nextProps) propKey$221 = nextProps[lastProp], propKey = lastProps[lastProp], !nextProps.hasOwnProperty(lastProp) || propKey$221 === propKey || null == propKey$221 && null == propKey || setProp(domElement, tag, lastProp, propKey$221, nextProps, propKey);
		}
		function isLikelyStaticResource(initiatorType) {
			switch (initiatorType) {
				case "css":
				case "script":
				case "font":
				case "img":
				case "image":
				case "input":
				case "link": return !0;
				default: return !1;
			}
		}
		function estimateBandwidth() {
			if ("function" === typeof performance.getEntriesByType) {
				for (var count = 0, bits = 0, resourceEntries = performance.getEntriesByType("resource"), i = 0; i < resourceEntries.length; i++) {
					var entry = resourceEntries[i], transferSize = entry.transferSize, initiatorType = entry.initiatorType, duration = entry.duration;
					if (transferSize && duration && isLikelyStaticResource(initiatorType)) {
						initiatorType = 0;
						duration = entry.responseEnd;
						for (i += 1; i < resourceEntries.length; i++) {
							var overlapEntry = resourceEntries[i], overlapStartTime = overlapEntry.startTime;
							if (overlapStartTime > duration) break;
							var overlapTransferSize = overlapEntry.transferSize, overlapInitiatorType = overlapEntry.initiatorType;
							overlapTransferSize && isLikelyStaticResource(overlapInitiatorType) && (overlapEntry = overlapEntry.responseEnd, initiatorType += overlapTransferSize * (overlapEntry < duration ? 1 : (duration - overlapStartTime) / (overlapEntry - overlapStartTime)));
						}
						--i;
						bits += 8 * (transferSize + initiatorType) / (entry.duration / 1e3);
						count++;
						if (10 < count) break;
					}
				}
				if (0 < count) return bits / count / 1e6;
			}
			return navigator.connection && (count = navigator.connection.downlink, "number" === typeof count) ? count : 5;
		}
		var eventsEnabled = null;
		var selectionInformation = null;
		function getOwnerDocumentFromRootContainer(rootContainerElement) {
			return 9 === rootContainerElement.nodeType ? rootContainerElement : rootContainerElement.ownerDocument;
		}
		function getOwnHostContext(namespaceURI) {
			switch (namespaceURI) {
				case "http://www.w3.org/2000/svg": return 1;
				case "http://www.w3.org/1998/Math/MathML": return 2;
				default: return 0;
			}
		}
		function getChildHostContextProd(parentNamespace, type) {
			if (0 === parentNamespace) switch (type) {
				case "svg": return 1;
				case "math": return 2;
				default: return 0;
			}
			return 1 === parentNamespace && "foreignObject" === type ? 0 : parentNamespace;
		}
		function createHoistableInstance(type, props, rootContainerInstance, internalInstanceHandle) {
			rootContainerInstance = getOwnerDocumentFromRootContainer(rootContainerInstance).createElement(type);
			rootContainerInstance[internalInstanceKey] = internalInstanceHandle;
			rootContainerInstance[internalPropsKey] = props;
			setInitialProperties(rootContainerInstance, type, props);
			markNodeAsHoistable(rootContainerInstance);
			return rootContainerInstance;
		}
		function shouldSetTextContent(type, props) {
			return "textarea" === type || "noscript" === type || "string" === typeof props.children || "number" === typeof props.children || "bigint" === typeof props.children || "object" === typeof props.dangerouslySetInnerHTML && null !== props.dangerouslySetInnerHTML && null != props.dangerouslySetInnerHTML.__html;
		}
		var currentPopstateTransitionEvent = null;
		function shouldAttemptEagerTransition() {
			var event = window.event;
			if (event && "popstate" === event.type) {
				if (event === currentPopstateTransitionEvent) return !1;
				currentPopstateTransitionEvent = event;
				return !0;
			}
			currentPopstateTransitionEvent = null;
			return !1;
		}
		var scheduleTimeout = "function" === typeof setTimeout ? setTimeout : void 0;
		var cancelTimeout = "function" === typeof clearTimeout ? clearTimeout : void 0;
		var localPromise = "function" === typeof Promise ? Promise : void 0;
		var localRequestAnimationFrame = "function" === typeof requestAnimationFrame ? requestAnimationFrame : scheduleTimeout;
		var scheduleMicrotask = "function" === typeof queueMicrotask ? queueMicrotask : "undefined" !== typeof localPromise ? function(callback) {
			return localPromise.resolve(null).then(callback).catch(handleErrorInNextTick);
		} : scheduleTimeout;
		function handleErrorInNextTick(error) {
			setTimeout(function() {
				throw error;
			});
		}
		function isSingletonScope(type) {
			return "head" === type;
		}
		function clearHydrationBoundary(parentInstance, hydrationInstance) {
			var node = hydrationInstance, depth = 0;
			do {
				var nextNode = node.nextSibling;
				parentInstance.removeChild(node);
				if (nextNode && 8 === nextNode.nodeType) if (node = nextNode.data, "/$" === node || "/&" === node) {
					if (0 === depth) {
						parentInstance.removeChild(nextNode);
						retryIfBlockedOn(hydrationInstance);
						return;
					}
					depth--;
				} else if ("$" === node || "$?" === node || "$~" === node || "$!" === node || "&" === node) depth++;
				else if ("html" === node) clearSingletonPreambleContribution(parentInstance.ownerDocument.documentElement);
				else if ("head" === node) {
					node = parentInstance.ownerDocument.head;
					clearSingletonPreambleContribution(node);
					for (var node$jscomp$0 = node.firstChild; node$jscomp$0;) {
						var nextNode$jscomp$0 = node$jscomp$0.nextSibling, nodeName = node$jscomp$0.nodeName;
						node$jscomp$0[internalHoistableMarker] || "SCRIPT" === nodeName || "STYLE" === nodeName || "LINK" === nodeName && "stylesheet" === node$jscomp$0.rel.toLowerCase() || node.removeChild(node$jscomp$0);
						node$jscomp$0 = nextNode$jscomp$0;
					}
				} else "body" === node && clearSingletonPreambleContribution(parentInstance.ownerDocument.body);
				node = nextNode;
			} while (node);
			retryIfBlockedOn(hydrationInstance);
		}
		function hideOrUnhideDehydratedBoundary(suspenseInstance, isHidden) {
			var node = suspenseInstance;
			suspenseInstance = 0;
			do {
				var nextNode = node.nextSibling;
				1 === node.nodeType ? isHidden ? (node._stashedDisplay = node.style.display, node.style.display = "none") : (node.style.display = node._stashedDisplay || "", "" === node.getAttribute("style") && node.removeAttribute("style")) : 3 === node.nodeType && (isHidden ? (node._stashedText = node.nodeValue, node.nodeValue = "") : node.nodeValue = node._stashedText || "");
				if (nextNode && 8 === nextNode.nodeType) if (node = nextNode.data, "/$" === node) if (0 === suspenseInstance) break;
				else suspenseInstance--;
				else "$" !== node && "$?" !== node && "$~" !== node && "$!" !== node || suspenseInstance++;
				node = nextNode;
			} while (node);
		}
		function applyViewTransitionName(instance, name, className) {
			name = CSS.escape(name) !== name ? "r-" + btoa(name).replace(/=/g, "") : name;
			instance.style.viewTransitionName = name;
			null != className && (instance.style.viewTransitionClass = className);
			className = getComputedStyle(instance);
			if ("inline" === className.display) {
				name = instance.getClientRects();
				if (1 === name.length) var JSCompiler_inline_result = 1;
				else for (var i = JSCompiler_inline_result = 0; i < name.length; i++) {
					var rect = name[i];
					0 < rect.width && 0 < rect.height && JSCompiler_inline_result++;
				}
				1 === JSCompiler_inline_result && (instance = instance.style, instance.display = 1 === name.length ? "inline-block" : "block", instance.marginTop = "-" + className.paddingTop, instance.marginBottom = "-" + className.paddingBottom);
			}
		}
		function restoreViewTransitionName(instance, props) {
			instance = instance.style;
			props = props.style;
			var viewTransitionName = null != props ? props.hasOwnProperty("viewTransitionName") ? props.viewTransitionName : props.hasOwnProperty("view-transition-name") ? props["view-transition-name"] : null : null;
			instance.viewTransitionName = null == viewTransitionName || "boolean" === typeof viewTransitionName ? "" : ("" + viewTransitionName).trim();
			viewTransitionName = null != props ? props.hasOwnProperty("viewTransitionClass") ? props.viewTransitionClass : props.hasOwnProperty("view-transition-class") ? props["view-transition-class"] : null : null;
			instance.viewTransitionClass = null == viewTransitionName || "boolean" === typeof viewTransitionName ? "" : ("" + viewTransitionName).trim();
			"inline-block" === instance.display && (null == props ? instance.display = instance.margin = "" : (viewTransitionName = props.display, instance.display = null == viewTransitionName || "boolean" === typeof viewTransitionName ? "" : viewTransitionName, viewTransitionName = props.margin, null != viewTransitionName ? instance.margin = viewTransitionName : (viewTransitionName = props.hasOwnProperty("marginTop") ? props.marginTop : props["margin-top"], instance.marginTop = null == viewTransitionName || "boolean" === typeof viewTransitionName ? "" : viewTransitionName, props = props.hasOwnProperty("marginBottom") ? props.marginBottom : props["margin-bottom"], instance.marginBottom = null == props || "boolean" === typeof props ? "" : props)));
		}
		function createMeasurement(rect, computedStyle, element) {
			element = element.ownerDocument.defaultView;
			return {
				rect,
				abs: "absolute" === computedStyle.position || "fixed" === computedStyle.position,
				clip: "none" !== computedStyle.clipPath || "visible" !== computedStyle.overflow || "none" !== computedStyle.filter || "none" !== computedStyle.mask || "none" !== computedStyle.mask || "0px" !== computedStyle.borderRadius,
				view: 0 <= rect.bottom && 0 <= rect.right && rect.top <= element.innerHeight && rect.left <= element.innerWidth
			};
		}
		function measureInstance(instance) {
			return createMeasurement(instance.getBoundingClientRect(), getComputedStyle(instance), instance);
		}
		function measureClonedInstance(instance) {
			var measuredRect = instance.getBoundingClientRect();
			measuredRect = new DOMRect(measuredRect.x + 2e4, measuredRect.y + 2e4, measuredRect.width, measuredRect.height);
			var computedStyle = getComputedStyle(instance);
			return createMeasurement(measuredRect, computedStyle, instance);
		}
		function forceLayout(ownerDocument) {
			return ownerDocument.documentElement.clientHeight;
		}
		function waitForImageToLoad(resolve) {
			this.addEventListener("load", resolve);
			this.addEventListener("error", resolve);
		}
		function startViewTransition(suspendedState, rootContainer, transitionTypes, mutationCallback, layoutCallback, afterMutationCallback, spawnedWorkCallback, passiveCallback, errorCallback) {
			var ownerDocument = 9 === rootContainer.nodeType ? rootContainer : rootContainer.ownerDocument;
			try {
				var transition = ownerDocument.startViewTransition({
					update: function() {
						var ownerWindow = ownerDocument.defaultView, pendingNavigation = ownerWindow.navigation && ownerWindow.navigation.transition, previousFontLoadingStatus = ownerDocument.fonts.status;
						mutationCallback();
						var blockingPromises = [];
						"loaded" === previousFontLoadingStatus && (forceLayout(ownerDocument), "loading" === ownerDocument.fonts.status && blockingPromises.push(ownerDocument.fonts.ready));
						previousFontLoadingStatus = blockingPromises.length;
						if (null !== suspendedState) for (var suspenseyImages = suspendedState.suspenseyImages, imgBytes = 0, i = 0; i < suspenseyImages.length; i++) {
							var suspenseyImage = suspenseyImages[i];
							if (!suspenseyImage.complete) {
								var rect = suspenseyImage.getBoundingClientRect();
								if (0 < rect.bottom && 0 < rect.right && rect.top < ownerWindow.innerHeight && rect.left < ownerWindow.innerWidth) {
									imgBytes += estimateImageBytes(suspenseyImage);
									if (imgBytes > estimatedBytesWithinLimit) {
										blockingPromises.length = previousFontLoadingStatus;
										break;
									}
									suspenseyImage = new Promise(waitForImageToLoad.bind(suspenseyImage));
									blockingPromises.push(suspenseyImage);
								}
							}
						}
						if (0 < blockingPromises.length) return ownerWindow = Promise.race([Promise.all(blockingPromises), new Promise(function(resolve) {
							return setTimeout(resolve, 500);
						})]).then(layoutCallback, layoutCallback), (pendingNavigation ? Promise.allSettled([pendingNavigation.finished, ownerWindow]) : ownerWindow).then(afterMutationCallback, afterMutationCallback);
						layoutCallback();
						if (pendingNavigation) return pendingNavigation.finished.then(afterMutationCallback, afterMutationCallback);
						afterMutationCallback();
					},
					types: transitionTypes
				});
				ownerDocument.__reactViewTransition = transition;
				var viewTransitionAnimations = [];
				transition.ready.then(function() {
					for (var animations = ownerDocument.documentElement.getAnimations({ subtree: !0 }), i = 0; i < animations.length; i++) {
						var animation = animations[i], effect = animation.effect, pseudoElement = effect.pseudoElement;
						if (null != pseudoElement && pseudoElement.startsWith("::view-transition")) {
							viewTransitionAnimations.push(animation);
							animation = effect.getKeyframes();
							for (var height = pseudoElement = void 0, unchangedDimensions = !0, j = 0; j < animation.length; j++) {
								var keyframe = animation[j], w = keyframe.width;
								if (void 0 === pseudoElement) pseudoElement = w;
								else if (pseudoElement !== w) {
									unchangedDimensions = !1;
									break;
								}
								w = keyframe.height;
								if (void 0 === height) height = w;
								else if (height !== w) {
									unchangedDimensions = !1;
									break;
								}
								delete keyframe.width;
								delete keyframe.height;
								"none" === keyframe.transform && delete keyframe.transform;
							}
							unchangedDimensions && void 0 !== pseudoElement && void 0 !== height && (effect.setKeyframes(animation), unchangedDimensions = getComputedStyle(effect.target, effect.pseudoElement), unchangedDimensions.width !== pseudoElement || unchangedDimensions.height !== height) && (unchangedDimensions = animation[0], unchangedDimensions.width = pseudoElement, unchangedDimensions.height = height, unchangedDimensions = animation[animation.length - 1], unchangedDimensions.width = pseudoElement, unchangedDimensions.height = height, effect.setKeyframes(animation));
						}
					}
					spawnedWorkCallback();
				}, function(error) {
					ownerDocument.__reactViewTransition === transition && (ownerDocument.__reactViewTransition = null);
					try {
						if ("object" === typeof error && null !== error) switch (error.name) {
							case "InvalidStateError": if ("View transition was skipped because document visibility state is hidden." === error.message || "Skipping view transition because document visibility state has become hidden." === error.message || "Skipping view transition because viewport size changed." === error.message || "Transition was aborted because of invalid state" === error.message) error = null;
						}
						null !== error && errorCallback(error);
					} finally {
						mutationCallback(), layoutCallback(), spawnedWorkCallback();
					}
				});
				transition.finished.finally(function() {
					for (var i = 0; i < viewTransitionAnimations.length; i++) viewTransitionAnimations[i].cancel();
					ownerDocument.__reactViewTransition === transition && (ownerDocument.__reactViewTransition = null);
					passiveCallback();
				});
				return transition;
			} catch (x) {
				return mutationCallback(), layoutCallback(), spawnedWorkCallback(), null;
			}
		}
		function ViewTransitionPseudoElement(pseudo, name) {
			this._scope = document.documentElement;
			this._selector = "::view-transition-" + pseudo + "(" + name + ")";
		}
		ViewTransitionPseudoElement.prototype.animate = function(keyframes, options) {
			options = "number" === typeof options ? { duration: options } : assign({}, options);
			options.pseudoElement = this._selector;
			return this._scope.animate(keyframes, options);
		};
		ViewTransitionPseudoElement.prototype.getAnimations = function() {
			for (var scope = this._scope, selector = this._selector, animations = scope.getAnimations({ subtree: !0 }), result = [], i = 0; i < animations.length; i++) {
				var effect = animations[i].effect;
				null !== effect && effect.target === scope && effect.pseudoElement === selector && result.push(animations[i]);
			}
			return result;
		};
		ViewTransitionPseudoElement.prototype.getComputedStyle = function() {
			return getComputedStyle(this._scope, this._selector);
		};
		function createViewTransitionInstance(name) {
			return {
				name,
				group: new ViewTransitionPseudoElement("group", name),
				imagePair: new ViewTransitionPseudoElement("image-pair", name),
				old: new ViewTransitionPseudoElement("old", name),
				new: new ViewTransitionPseudoElement("new", name)
			};
		}
		function FragmentInstance(fragmentFiber) {
			this._fragmentFiber = fragmentFiber;
			this._observers = this._eventListeners = null;
		}
		FragmentInstance.prototype.addEventListener = function(type, listener, optionsOrUseCapture) {
			var signal = null, cleanup = null;
			if (null != optionsOrUseCapture && "boolean" !== typeof optionsOrUseCapture && (signal = optionsOrUseCapture.signal || null, null !== signal && signal.aborted)) return;
			null === this._eventListeners && (this._eventListeners = []);
			var listeners = this._eventListeners;
			if (-1 === indexOfEventListener(listeners, type, listener, optionsOrUseCapture)) {
				var fragmentInstance = this, attachedListener = listener;
				null != optionsOrUseCapture && "boolean" !== typeof optionsOrUseCapture && !0 === optionsOrUseCapture.once && (attachedListener = function(event) {
					fragmentInstance.removeEventListener(type, listener, optionsOrUseCapture);
					"function" === typeof listener ? listener.call(this, event) : listener.handleEvent(event);
				});
				null !== signal && (cleanup = fragmentInstance.removeEventListener.bind(fragmentInstance, type, listener, optionsOrUseCapture), signal.addEventListener("abort", cleanup, { once: !0 }), cleanup = signal.removeEventListener.bind(signal, "abort", cleanup));
				signal = getAttachOptions(optionsOrUseCapture);
				listeners.push({
					type,
					listener,
					optionsOrUseCapture,
					attachedListener,
					cleanup
				});
				traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, addEventListenerToChild, type, attachedListener, signal);
			}
			this._eventListeners = listeners;
		};
		function addEventListenerToChild(child, type, listener, optionsOrUseCapture) {
			getInstanceFromHostFiber(child).addEventListener(type, listener, optionsOrUseCapture);
			return !1;
		}
		FragmentInstance.prototype.removeEventListener = function(type, listener, optionsOrUseCapture) {
			var listeners = this._eventListeners;
			if (null !== listeners && (listener = indexOfEventListener(listeners, type, listener, optionsOrUseCapture), -1 !== listener)) {
				var _listeners$index = listeners[listener];
				optionsOrUseCapture = _listeners$index.attachedListener;
				var cleanup = _listeners$index.cleanup;
				_listeners$index = getAttachOptions(_listeners$index.optionsOrUseCapture);
				traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, removeEventListenerFromChild, type, optionsOrUseCapture, _listeners$index);
				listeners.splice(listener, 1);
				null !== cleanup && cleanup();
			}
		};
		function removeEventListenerFromChild(child, type, listener, optionsOrUseCapture) {
			getInstanceFromHostFiber(child).removeEventListener(type, listener, optionsOrUseCapture);
			return !1;
		}
		function getAttachOptions(opts) {
			return null != opts && "boolean" !== typeof opts && (!0 === opts.once || opts.signal instanceof AbortSignal) ? {
				capture: opts.capture,
				passive: opts.passive
			} : opts;
		}
		function normalizeListenerOptions(opts) {
			return null == opts ? "c=0" : "boolean" === typeof opts ? "c=" + (opts ? "1" : "0") : "c=" + (opts.capture ? "1" : "0");
		}
		function indexOfEventListener(eventListeners, type, listener, optionsOrUseCapture) {
			if (0 === eventListeners.length) return -1;
			optionsOrUseCapture = normalizeListenerOptions(optionsOrUseCapture);
			for (var i = 0; i < eventListeners.length; i++) {
				var item = eventListeners[i];
				if (item.type === type && item.listener === listener && normalizeListenerOptions(item.optionsOrUseCapture) === optionsOrUseCapture) return i;
			}
			return -1;
		}
		FragmentInstance.prototype.dispatchEvent = function(event) {
			var parentHostFiber = getFragmentParentInstanceOrContainerFiber(this._fragmentFiber);
			if (null === parentHostFiber) return !0;
			parentHostFiber = getInstanceFromHostFiber(parentHostFiber);
			var eventListeners = this._eventListeners;
			if (null !== eventListeners && 0 < eventListeners.length || !event.bubbles) {
				var temp = 9 === parentHostFiber.nodeType ? parentHostFiber.createComment("") : document.createTextNode("");
				if (eventListeners) for (var i = 0; i < eventListeners.length; i++) {
					var _eventListeners$i = eventListeners[i];
					temp.addEventListener(_eventListeners$i.type, _eventListeners$i.attachedListener, getAttachOptions(_eventListeners$i.optionsOrUseCapture));
				}
				parentHostFiber.appendChild(temp);
				event = temp.dispatchEvent(event);
				if (eventListeners) for (i = 0; i < eventListeners.length; i++) _eventListeners$i = eventListeners[i], temp.removeEventListener(_eventListeners$i.type, _eventListeners$i.attachedListener, getAttachOptions(_eventListeners$i.optionsOrUseCapture));
				parentHostFiber.removeChild(temp);
				return event;
			}
			return parentHostFiber.dispatchEvent(event);
		};
		FragmentInstance.prototype.focus = function(focusOptions) {
			traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !0, setFocusOnFiberIfFocusable, focusOptions, void 0, void 0);
		};
		function setFocusOnFiberIfFocusable(fiber, focusOptions) {
			if (6 === fiber.tag) return !1;
			fiber = getInstanceFromHostFiber(fiber);
			return setFocusIfFocusable(fiber, focusOptions);
		}
		FragmentInstance.prototype.focusLast = function(focusOptions) {
			var children = [];
			traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !0, collectChildren, children, void 0, void 0);
			for (var i = children.length - 1; 0 <= i && !setFocusOnFiberIfFocusable(children[i], focusOptions); i--);
		};
		function collectChildren(child, collection) {
			collection.push(child);
			return !1;
		}
		FragmentInstance.prototype.blur = function() {
			var parentHostFiber = getFragmentParentInstanceOrContainerFiber(this._fragmentFiber);
			null !== parentHostFiber && (parentHostFiber = getInstanceFromHostFiber(parentHostFiber), parentHostFiber = getOwnerDocumentFromRootContainer(parentHostFiber).activeElement, null !== parentHostFiber && traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, blurActiveElementWithinFragment, parentHostFiber, void 0, void 0));
		};
		function blurActiveElementWithinFragment(child, activeElement) {
			if (6 === child.tag) return !1;
			child = getInstanceFromHostFiber(child);
			return child === activeElement || child.contains(activeElement) ? (activeElement.blur(), !0) : !1;
		}
		FragmentInstance.prototype.observeUsing = function(observer) {
			null === this._observers && (this._observers = new Set());
			this._observers.add(observer);
			traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, observeChild, observer, void 0, void 0);
		};
		function observeChild(child, observer) {
			if (6 === child.tag) return !1;
			child = getInstanceFromHostFiber(child);
			observer.observe(child);
			return !1;
		}
		FragmentInstance.prototype.unobserveUsing = function(observer) {
			var observers = this._observers;
			if (null !== observers && observers.has(observer)) {
				observers.delete(observer);
				traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, unobserveChild, observer, void 0, void 0);
				for (var i = observers = 0; i < pendingIntersectionUnobserves.length; i++) {
					var pending = pendingIntersectionUnobserves[i];
					pending.fragmentInstance === this && pending.observer === observer ? observer.unobserve(pending.instance) : pendingIntersectionUnobserves[observers++] = pending;
				}
				pendingIntersectionUnobserves.length = observers;
			}
		};
		function unobserveChild(child, observer) {
			if (6 === child.tag) return !1;
			child = getInstanceFromHostFiber(child);
			observer.unobserve(child);
			return !1;
		}
		var pendingIntersectionUnobserves = [];
		var intersectionUnobserveScheduled = !1;
		function schedulePendingIntersectionUnobserve(fragmentInstance, observer, instance) {
			pendingIntersectionUnobserves.push({
				fragmentInstance,
				observer,
				instance
			});
			intersectionUnobserveScheduled || (intersectionUnobserveScheduled = !0, requestPostPaintCallback(function() {
				intersectionUnobserveScheduled = !1;
				var pending = pendingIntersectionUnobserves;
				pendingIntersectionUnobserves = [];
				for (var i = 0; i < pending.length; i++) {
					var item = pending[i];
					item.observer.unobserve(item.instance);
				}
			}));
		}
		FragmentInstance.prototype.getClientRects = function() {
			var rects = [];
			traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, collectClientRects, rects, void 0, void 0);
			return rects;
		};
		function collectClientRects(child, rects) {
			if (6 === child.tag) {
				child = child.stateNode;
				var range = child.ownerDocument.createRange();
				range.selectNodeContents(child);
				rects.push.apply(rects, range.getClientRects());
			} else child = getInstanceFromHostFiber(child), rects.push.apply(rects, child.getClientRects());
			return !1;
		}
		FragmentInstance.prototype.getRootNode = function(getRootNodeOptions) {
			var parentHostFiber = getFragmentParentInstanceOrContainerFiber(this._fragmentFiber);
			return null === parentHostFiber ? this : getInstanceFromHostFiber(parentHostFiber).getRootNode(getRootNodeOptions);
		};
		FragmentInstance.prototype.compareDocumentPosition = function(otherNode) {
			var parentHostFiber = getFragmentParentInstanceOrContainerFiber(this._fragmentFiber);
			if (null === parentHostFiber) return Node.DOCUMENT_POSITION_DISCONNECTED;
			var children = [];
			traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, collectChildren, children, void 0, void 0);
			var parentHostInstance = getInstanceFromHostFiber(parentHostFiber);
			if (0 === children.length) {
				children = parentHostInstance;
				if (fiberIsPortaledIntoHost(this._fragmentFiber)) {
					a: {
						for (parentHostFiber = this._fragmentFiber.return; null !== parentHostFiber;) {
							if (4 === parentHostFiber.tag) {
								parentHostFiber = parentHostFiber.stateNode.containerInfo;
								break a;
							}
							if (3 === parentHostFiber.tag || 5 === parentHostFiber.tag || 27 === parentHostFiber.tag) break;
							parentHostFiber = parentHostFiber.return;
						}
						parentHostFiber = null;
					}
					null != parentHostFiber && (children = parentHostFiber);
				}
				parentHostFiber = this._fragmentFiber;
				var result = parentHostInstance = children.compareDocumentPosition(otherNode);
				children === otherNode ? result = Node.DOCUMENT_POSITION_CONTAINS : parentHostInstance & Node.DOCUMENT_POSITION_CONTAINED_BY && (children = getFragmentInstanceOrTextInstanceSiblings(parentHostFiber)[1], null === children ? result = Node.DOCUMENT_POSITION_PRECEDING : (otherNode = getInstanceFromHostFiber(children).compareDocumentPosition(otherNode), result = 0 === otherNode || otherNode & Node.DOCUMENT_POSITION_FOLLOWING ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING));
				return result |= Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
			}
			parentHostFiber = getInstanceFromHostFiber(children[0]);
			result = getInstanceFromHostFiber(children[children.length - 1]);
			var parentHostInstanceFromDOM = fiberIsPortaledIntoHost(this._fragmentFiber) ? parentHostFiber.parentElement : parentHostInstance;
			if (null == parentHostInstanceFromDOM) return Node.DOCUMENT_POSITION_DISCONNECTED;
			parentHostInstance = parentHostInstanceFromDOM.compareDocumentPosition(parentHostFiber) & Node.DOCUMENT_POSITION_CONTAINED_BY;
			parentHostInstanceFromDOM = parentHostInstanceFromDOM.compareDocumentPosition(result) & Node.DOCUMENT_POSITION_CONTAINED_BY;
			var firstResult = parentHostFiber.compareDocumentPosition(otherNode), lastResult = result.compareDocumentPosition(otherNode), otherNodeIsWithinFirstOrLastChild = firstResult & Node.DOCUMENT_POSITION_CONTAINED_BY || lastResult & Node.DOCUMENT_POSITION_CONTAINED_BY;
			lastResult = parentHostInstance && parentHostInstanceFromDOM && firstResult & Node.DOCUMENT_POSITION_FOLLOWING && lastResult & Node.DOCUMENT_POSITION_PRECEDING;
			parentHostFiber = parentHostInstance && parentHostFiber === otherNode || parentHostInstanceFromDOM && result === otherNode || otherNodeIsWithinFirstOrLastChild || lastResult ? Node.DOCUMENT_POSITION_CONTAINED_BY : !parentHostInstance && parentHostFiber === otherNode || !parentHostInstanceFromDOM && result === otherNode ? Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC : firstResult;
			return parentHostFiber & Node.DOCUMENT_POSITION_DISCONNECTED || parentHostFiber & Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC || validateDocumentPositionWithFiberTree(parentHostFiber, this._fragmentFiber, children[0], children[children.length - 1], otherNode) ? parentHostFiber : Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
		};
		function validateDocumentPositionWithFiberTree(documentPosition, fragmentFiber, precedingBoundaryFiber, followingBoundaryFiber, otherNode) {
			var otherFiber = getClosestInstanceFromNode(otherNode);
			if (documentPosition & Node.DOCUMENT_POSITION_CONTAINED_BY) {
				if (precedingBoundaryFiber = !!otherFiber) a: {
					for (; null !== otherFiber;) {
						if (7 === otherFiber.tag && (otherFiber === fragmentFiber || otherFiber.alternate === fragmentFiber)) {
							precedingBoundaryFiber = !0;
							break a;
						}
						otherFiber = otherFiber.return;
					}
					precedingBoundaryFiber = !1;
				}
				return precedingBoundaryFiber;
			}
			if (documentPosition & Node.DOCUMENT_POSITION_CONTAINS) {
				if (null === otherFiber) return otherFiber = otherNode.ownerDocument, otherNode === otherFiber || otherNode === otherFiber.documentElement || otherNode === otherFiber.body;
				a: {
					otherFiber = fragmentFiber;
					for (fragmentFiber = getFragmentParentInstanceOrContainerFiber(fragmentFiber); null !== otherFiber;) {
						if (!(5 !== otherFiber.tag && 3 !== otherFiber.tag && 27 !== otherFiber.tag || otherFiber !== fragmentFiber && otherFiber.alternate !== fragmentFiber)) {
							otherFiber = !0;
							break a;
						}
						otherFiber = otherFiber.return;
					}
					otherFiber = !1;
				}
				return otherFiber;
			}
			return documentPosition & Node.DOCUMENT_POSITION_PRECEDING ? ((fragmentFiber = !!otherFiber) && !(fragmentFiber = otherFiber === precedingBoundaryFiber) && (fragmentFiber = getLowestCommonAncestor(precedingBoundaryFiber, otherFiber, getParentForFragmentAncestors), null === fragmentFiber ? fragmentFiber = !1 : (traverseVisibleInstancesAndTextInstances(fragmentFiber, !0, isFiberPrecedingCheck, otherFiber, precedingBoundaryFiber), otherFiber = searchTarget, searchTarget = null, fragmentFiber = null !== otherFiber)), fragmentFiber) : documentPosition & Node.DOCUMENT_POSITION_FOLLOWING ? ((fragmentFiber = !!otherFiber) && !(fragmentFiber = otherFiber === followingBoundaryFiber) && (fragmentFiber = getLowestCommonAncestor(followingBoundaryFiber, otherFiber, getParentForFragmentAncestors), null === fragmentFiber ? fragmentFiber = !1 : (traverseVisibleInstancesAndTextInstances(fragmentFiber, !0, isFiberFollowingCheck, otherFiber, followingBoundaryFiber), otherFiber = searchTarget, searchBoundary = searchTarget = null, fragmentFiber = null !== otherFiber)), fragmentFiber) : !1;
		}
		function scrollTextNodeIntoView(textNode, resolvedAlignToTop) {
			var range = textNode.ownerDocument.createRange();
			range.selectNodeContents(textNode);
			textNode = range.getBoundingClientRect();
			window.scrollTo(window.scrollX + textNode.left, resolvedAlignToTop ? window.scrollY + textNode.top : window.scrollY + textNode.bottom - window.innerHeight);
		}
		FragmentInstance.prototype.scrollIntoView = function(alignToTop) {
			if ("object" === typeof alignToTop) throw Error(formatProdErrorMessage(566));
			var children = [];
			traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, collectChildren, children, void 0, void 0);
			var resolvedAlignToTop = !1 !== alignToTop;
			if (0 === children.length) {
				var hostSiblings = getFragmentInstanceOrTextInstanceSiblings(this._fragmentFiber);
				hostSiblings = resolvedAlignToTop ? hostSiblings[1] || hostSiblings[0] || getFragmentParentInstanceOrContainerFiber(this._fragmentFiber) : hostSiblings[0] || hostSiblings[1];
				if (null === hostSiblings) return;
				if (6 === hostSiblings.tag) {
					alignToTop = getInstanceFromHostFiber(hostSiblings);
					scrollTextNodeIntoView(alignToTop, resolvedAlignToTop);
					return;
				}
				hostSiblings = getInstanceFromHostFiber(hostSiblings);
				if (9 !== hostSiblings.nodeType) {
					if (11 === hostSiblings.nodeType) {
						resolvedAlignToTop = "host" in hostSiblings ? hostSiblings.host : null;
						null !== resolvedAlignToTop && resolvedAlignToTop.scrollIntoView(alignToTop);
						return;
					}
					hostSiblings.scrollIntoView(alignToTop);
				}
			}
			for (hostSiblings = resolvedAlignToTop ? children.length - 1 : 0; hostSiblings !== (resolvedAlignToTop ? -1 : children.length);) {
				var child = children[hostSiblings];
				6 === child.tag ? (child = getInstanceFromHostFiber(child), scrollTextNodeIntoView(child, resolvedAlignToTop)) : getInstanceFromHostFiber(child).scrollIntoView(alignToTop);
				hostSiblings += resolvedAlignToTop ? -1 : 1;
			}
		};
		function addFragmentHandleToFiber(child, fragmentInstance) {
			child = getInstanceFromHostFiber(child);
			addFragmentHandleToInstance(child, fragmentInstance);
			return !1;
		}
		function addFragmentHandleToInstance(instance, fragmentInstance) {
			instance.reactFragments ??= new Set();
			instance.reactFragments.add(fragmentInstance);
		}
		function commitNewChildToFragmentInstance(childInstance, fragmentInstance) {
			var eventListeners = fragmentInstance._eventListeners;
			if (null !== eventListeners) for (var i$jscomp$0 = 0; i$jscomp$0 < eventListeners.length; i$jscomp$0++) {
				var _eventListeners$i3 = eventListeners[i$jscomp$0];
				childInstance.addEventListener(_eventListeners$i3.type, _eventListeners$i3.attachedListener, getAttachOptions(_eventListeners$i3.optionsOrUseCapture));
			}
			3 !== childInstance.nodeType && (eventListeners = fragmentInstance._observers, null !== eventListeners && eventListeners.forEach(function(observer) {
				for (var writeIdx = 0, i = 0; i < pendingIntersectionUnobserves.length; i++) {
					var pending = pendingIntersectionUnobserves[i];
					if (pending.fragmentInstance !== fragmentInstance || pending.observer !== observer || pending.instance !== childInstance) pendingIntersectionUnobserves[writeIdx++] = pending;
				}
				pendingIntersectionUnobserves.length = writeIdx;
				observer.observe(childInstance);
			}), addFragmentHandleToInstance(childInstance, fragmentInstance));
		}
		function deleteChildFromFragmentInstance(childInstance, fragmentInstance) {
			var eventListeners = fragmentInstance._eventListeners;
			if (null !== eventListeners) for (var i = 0; i < eventListeners.length; i++) {
				var _eventListeners$i4 = eventListeners[i];
				childInstance.removeEventListener(_eventListeners$i4.type, _eventListeners$i4.attachedListener, getAttachOptions(_eventListeners$i4.optionsOrUseCapture));
			}
			3 !== childInstance.nodeType && (eventListeners = fragmentInstance._observers, null !== eventListeners && eventListeners.forEach(function(observer) {
				"string" === typeof observer.rootMargin ? schedulePendingIntersectionUnobserve(fragmentInstance, observer, childInstance) : observer.unobserve(childInstance);
			}), null != childInstance.reactFragments && childInstance.reactFragments.delete(fragmentInstance));
		}
		function clearContainerSparingly(container) {
			var nextNode = container.firstChild;
			nextNode && 10 === nextNode.nodeType && (nextNode = nextNode.nextSibling);
			for (; nextNode;) {
				var node = nextNode;
				nextNode = nextNode.nextSibling;
				switch (node.nodeName) {
					case "HTML":
					case "HEAD":
					case "BODY":
						clearContainerSparingly(node);
						detachDeletedInstance(node);
						continue;
					case "SCRIPT":
					case "STYLE": continue;
					case "LINK": if ("stylesheet" === node.rel.toLowerCase()) continue;
				}
				container.removeChild(node);
			}
		}
		function canHydrateInstance(instance, type, props, inRootOrSingleton) {
			for (; 1 === instance.nodeType;) {
				var anyProps = props;
				if (instance.nodeName.toLowerCase() !== type.toLowerCase()) {
					if (!inRootOrSingleton && ("INPUT" !== instance.nodeName || "hidden" !== instance.type)) break;
				} else if (!inRootOrSingleton) if ("input" === type && "hidden" === instance.type) {
					var name = null == anyProps.name ? null : "" + anyProps.name;
					if ("hidden" === anyProps.type && instance.getAttribute("name") === name) return instance;
				} else return instance;
				else if (!instance[internalHoistableMarker]) switch (type) {
					case "meta":
						if (!instance.hasAttribute("itemprop")) break;
						return instance;
					case "link":
						name = instance.getAttribute("rel");
						if ("stylesheet" === name && instance.hasAttribute("data-precedence")) break;
						else if (name !== anyProps.rel || instance.getAttribute("href") !== (null == anyProps.href || "" === anyProps.href ? null : anyProps.href) || instance.getAttribute("crossorigin") !== (null == anyProps.crossOrigin ? null : anyProps.crossOrigin) || instance.getAttribute("title") !== (null == anyProps.title ? null : anyProps.title)) break;
						return instance;
					case "style":
						if (instance.hasAttribute("data-precedence")) break;
						return instance;
					case "script":
						name = instance.getAttribute("src");
						if ((name !== (null == anyProps.src ? null : anyProps.src) || instance.getAttribute("type") !== (null == anyProps.type ? null : anyProps.type) || instance.getAttribute("crossorigin") !== (null == anyProps.crossOrigin ? null : anyProps.crossOrigin)) && name && instance.hasAttribute("async") && !instance.hasAttribute("itemprop")) break;
						return instance;
					default: return instance;
				}
				instance = getNextHydratable(instance.nextSibling);
				if (null === instance) break;
			}
			return null;
		}
		function canHydrateTextInstance(instance, text, inRootOrSingleton) {
			if ("" === text) return null;
			for (; 3 !== instance.nodeType;) {
				if ((1 !== instance.nodeType || "INPUT" !== instance.nodeName || "hidden" !== instance.type) && !inRootOrSingleton) return null;
				instance = getNextHydratable(instance.nextSibling);
				if (null === instance) return null;
			}
			return instance;
		}
		function canHydrateHydrationBoundary(instance, inRootOrSingleton) {
			for (; 8 !== instance.nodeType;) {
				if ((1 !== instance.nodeType || "INPUT" !== instance.nodeName || "hidden" !== instance.type) && !inRootOrSingleton) return null;
				instance = getNextHydratable(instance.nextSibling);
				if (null === instance) return null;
			}
			return instance;
		}
		function isSuspenseInstancePending(instance) {
			return "$?" === instance.data || "$~" === instance.data;
		}
		function isSuspenseInstanceFallback(instance) {
			return "$!" === instance.data || "$?" === instance.data && "loading" !== instance.ownerDocument.readyState;
		}
		function registerSuspenseInstanceRetry(instance, callback) {
			var ownerDocument = instance.ownerDocument;
			if ("$~" === instance.data) instance._reactRetry = callback;
			else if ("$?" !== instance.data || "loading" !== ownerDocument.readyState) callback();
			else {
				var listener = function() {
					callback();
					ownerDocument.removeEventListener("DOMContentLoaded", listener);
				};
				ownerDocument.addEventListener("DOMContentLoaded", listener);
				instance._reactRetry = listener;
			}
		}
		function getNextHydratable(node) {
			for (; null != node; node = node.nextSibling) {
				var nodeType = node.nodeType;
				if (1 === nodeType || 3 === nodeType) break;
				if (8 === nodeType) {
					nodeType = node.data;
					if ("$" === nodeType || "$!" === nodeType || "$?" === nodeType || "$~" === nodeType || "&" === nodeType || "F!" === nodeType || "F" === nodeType) break;
					if ("/$" === nodeType || "/&" === nodeType) return null;
				}
			}
			return node;
		}
		var previousHydratableOnEnteringScopedSingleton = null;
		function getNextHydratableInstanceAfterHydrationBoundary(hydrationInstance) {
			hydrationInstance = hydrationInstance.nextSibling;
			for (var depth = 0; hydrationInstance;) {
				if (8 === hydrationInstance.nodeType) {
					var data = hydrationInstance.data;
					if ("/$" === data || "/&" === data) {
						if (0 === depth) return getNextHydratable(hydrationInstance.nextSibling);
						depth--;
					} else "$" !== data && "$!" !== data && "$?" !== data && "$~" !== data && "&" !== data || depth++;
				}
				hydrationInstance = hydrationInstance.nextSibling;
			}
			return null;
		}
		function getParentHydrationBoundary(targetInstance) {
			targetInstance = targetInstance.previousSibling;
			for (var depth = 0; targetInstance;) {
				if (8 === targetInstance.nodeType) {
					var data = targetInstance.data;
					if ("$" === data || "$!" === data || "$?" === data || "$~" === data || "&" === data) {
						if (0 === depth) return targetInstance;
						depth--;
					} else "/$" !== data && "/&" !== data || depth++;
				}
				targetInstance = targetInstance.previousSibling;
			}
			return null;
		}
		function setFocusIfFocusable(node, focusOptions) {
			function handleFocus() {
				didFocus = !0;
			}
			if (node.ownerDocument.activeElement === node) return !0;
			var didFocus = !1;
			try {
				node.ownerDocument.addEventListener("focus", handleFocus, !0), (node.focus || HTMLElement.prototype.focus).call(node, focusOptions);
			} finally {
				node.ownerDocument.removeEventListener("focus", handleFocus, !0);
			}
			return didFocus;
		}
		function requestPostPaintCallback(callback) {
			localRequestAnimationFrame(function() {
				localRequestAnimationFrame(function(time) {
					return callback(time);
				});
			});
		}
		function resolveSingletonInstance(type, props, rootContainerInstance) {
			props = getOwnerDocumentFromRootContainer(rootContainerInstance);
			switch (type) {
				case "html":
					type = props.documentElement;
					if (!type) throw Error(formatProdErrorMessage(452));
					return type;
				case "head":
					type = props.head;
					if (!type) throw Error(formatProdErrorMessage(453));
					return type;
				case "body":
					type = props.body;
					if (!type) throw Error(formatProdErrorMessage(454));
					return type;
				default: throw Error(formatProdErrorMessage(451));
			}
		}
		function releaseSingletonInstance(instance, type, props) {
			for (var propKey in props) {
				var propValue = props[propKey];
				props.hasOwnProperty(propKey) && null != propValue && setProp(instance, type, propKey, null, emptyProps, propValue);
			}
			null != props.dangerouslySetInnerHTML && (instance.textContent = "");
			instance.onclick === noop$1 && (instance.onclick = null);
			detachDeletedInstance(instance);
		}
		function clearSingletonPreambleContribution(instance) {
			for (var attributes = instance.attributes; attributes.length;) instance.removeAttributeNode(attributes[0]);
			detachDeletedInstance(instance);
		}
		var preloadPropsMap = new Map();
		var preconnectsSet = new Set();
		function getHoistableRoot(container) {
			if ("function" === typeof container.getRootNode) {
				var rootNode = container.getRootNode();
				if (9 === rootNode.nodeType || 11 === rootNode.nodeType) return rootNode;
			}
			return 9 === container.nodeType ? container : container.ownerDocument;
		}
		var previousDispatcher = ReactDOMSharedInternals.d;
		ReactDOMSharedInternals.d = {
			f: flushSyncWork,
			r: requestFormReset,
			D: prefetchDNS,
			C: preconnect,
			L: preload,
			m: preloadModule,
			X: preinitScript,
			S: preinitStyle,
			M: preinitModuleScript
		};
		function flushSyncWork() {
			var previousWasRendering = previousDispatcher.f(), wasRendering = flushSyncWork$1();
			return previousWasRendering || wasRendering;
		}
		function requestFormReset(form) {
			var formInst = getInstanceFromNode(form);
			null !== formInst && 5 === formInst.tag && "form" === formInst.type ? requestFormReset$1(formInst) : previousDispatcher.r(form);
		}
		var globalDocument = "undefined" === typeof document ? null : document;
		function preconnectAs(rel, href, crossOrigin) {
			var ownerDocument = globalDocument;
			if (ownerDocument && "string" === typeof href && href) {
				var limitedEscapedHref = escapeSelectorAttributeValueInsideDoubleQuotes(href);
				limitedEscapedHref = "link[rel=\"" + rel + "\"][href=\"" + limitedEscapedHref + "\"]";
				"string" === typeof crossOrigin && (limitedEscapedHref += "[crossorigin=\"" + crossOrigin + "\"]");
				preconnectsSet.has(limitedEscapedHref) || (preconnectsSet.add(limitedEscapedHref), rel = {
					rel,
					crossOrigin,
					href
				}, null === ownerDocument.querySelector(limitedEscapedHref) && (href = ownerDocument.createElement("link"), setInitialProperties(href, "link", rel), markNodeAsHoistable(href), ownerDocument.head.appendChild(href)));
			}
		}
		function prefetchDNS(href) {
			previousDispatcher.D(href);
			preconnectAs("dns-prefetch", href, null);
		}
		function preconnect(href, crossOrigin) {
			previousDispatcher.C(href, crossOrigin);
			preconnectAs("preconnect", href, crossOrigin);
		}
		function preload(href, as, options) {
			previousDispatcher.L(href, as, options);
			var ownerDocument = globalDocument;
			if (ownerDocument && href && as) {
				var preloadSelector = "link[rel=\"preload\"][as=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(as) + "\"]";
				"image" === as ? options && options.imageSrcSet ? (preloadSelector += "[imagesrcset=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(options.imageSrcSet) + "\"]", "string" === typeof options.imageSizes && (preloadSelector += "[imagesizes=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(options.imageSizes) + "\"]")) : preloadSelector += "[href=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(href) + "\"]" : preloadSelector += "[href=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(href) + "\"]";
				var key = preloadSelector;
				switch (as) {
					case "style":
						key = getStyleKey(href);
						break;
					case "script": key = getScriptKey(href);
				}
				if (!(preloadPropsMap.has(key) || (href = assign({
					rel: "preload",
					href: "image" === as && options && options.imageSrcSet ? void 0 : href,
					as
				}, options), preloadPropsMap.set(key, href), null !== ownerDocument.querySelector(preloadSelector) || "style" === as && ownerDocument.querySelector(getStylesheetSelectorFromKey(key)) || "script" === as && ownerDocument.querySelector(getScriptSelectorFromKey(key))))) {
					var instance = ownerDocument.createElement("link");
					setInitialProperties(instance, "link", href);
					"style" === as && (instance[internalLoadPendingKey] = !0, instance.onload = instance.onerror = function() {
						clearPendingLoadOnNode(instance);
					});
					markNodeAsHoistable(instance);
					ownerDocument.head.appendChild(instance);
				}
			}
		}
		function preloadModule(href, options) {
			previousDispatcher.m(href, options);
			var ownerDocument = globalDocument;
			if (ownerDocument && href) {
				var as = options && "string" === typeof options.as ? options.as : "script", preloadSelector = "link[rel=\"modulepreload\"][as=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(as) + "\"][href=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(href) + "\"]", key = preloadSelector;
				switch (as) {
					case "audioworklet":
					case "paintworklet":
					case "serviceworker":
					case "sharedworker":
					case "worker":
					case "script": key = getScriptKey(href);
				}
				if (!preloadPropsMap.has(key) && (href = assign({
					rel: "modulepreload",
					href
				}, options), preloadPropsMap.set(key, href), null === ownerDocument.querySelector(preloadSelector))) {
					switch (as) {
						case "audioworklet":
						case "paintworklet":
						case "serviceworker":
						case "sharedworker":
						case "worker":
						case "script": if (ownerDocument.querySelector(getScriptSelectorFromKey(key))) return;
					}
					as = ownerDocument.createElement("link");
					setInitialProperties(as, "link", href);
					markNodeAsHoistable(as);
					ownerDocument.head.appendChild(as);
				}
			}
		}
		function preinitStyle(href, precedence, options) {
			previousDispatcher.S(href, precedence, options);
			var ownerDocument = globalDocument;
			if (ownerDocument && href) {
				var styles = getResourcesFromRoot(ownerDocument).hoistableStyles, key = getStyleKey(href);
				precedence = precedence || "default";
				var resource = styles.get(key);
				if (!resource) {
					var state = {
						loading: 0,
						preload: null
					};
					if (resource = ownerDocument.querySelector(getStylesheetSelectorFromKey(key))) state.loading = 5;
					else {
						href = assign({
							rel: "stylesheet",
							href,
							"data-precedence": precedence
						}, options);
						(options = preloadPropsMap.get(key)) && adoptPreloadPropsForStylesheet(href, options);
						var link = resource = ownerDocument.createElement("link");
						markNodeAsHoistable(link);
						setInitialProperties(link, "link", href);
						link._p = new Promise(function(resolve, reject) {
							link.onload = resolve;
							link.onerror = reject;
						});
						link.addEventListener("load", function() {
							state.loading |= 1;
						});
						link.addEventListener("error", function() {
							state.loading |= 2;
						});
						state.loading |= 4;
						insertStylesheet(resource, precedence, ownerDocument);
					}
					resource = {
						type: "stylesheet",
						instance: resource,
						count: 1,
						state
					};
					styles.set(key, resource);
				}
			}
		}
		function preinitScript(src, options) {
			previousDispatcher.X(src, options);
			var ownerDocument = globalDocument;
			if (ownerDocument && src) {
				var scripts = getResourcesFromRoot(ownerDocument).hoistableScripts, key = getScriptKey(src), resource = scripts.get(key);
				resource || (resource = ownerDocument.querySelector(getScriptSelectorFromKey(key)), resource || (src = assign({
					src,
					async: !0
				}, options), (options = preloadPropsMap.get(key)) && adoptPreloadPropsForScript(src, options), resource = ownerDocument.createElement("script"), markNodeAsHoistable(resource), setInitialProperties(resource, "link", src), ownerDocument.head.appendChild(resource)), resource = {
					type: "script",
					instance: resource,
					count: 1,
					state: null
				}, scripts.set(key, resource));
			}
		}
		function preinitModuleScript(src, options) {
			previousDispatcher.M(src, options);
			var ownerDocument = globalDocument;
			if (ownerDocument && src) {
				var scripts = getResourcesFromRoot(ownerDocument).hoistableScripts, key = getScriptKey(src), resource = scripts.get(key);
				resource || (resource = ownerDocument.querySelector(getScriptSelectorFromKey(key)), resource || (src = assign({
					src,
					async: !0,
					type: "module"
				}, options), (options = preloadPropsMap.get(key)) && adoptPreloadPropsForScript(src, options), resource = ownerDocument.createElement("script"), markNodeAsHoistable(resource), setInitialProperties(resource, "link", src), ownerDocument.head.appendChild(resource)), resource = {
					type: "script",
					instance: resource,
					count: 1,
					state: null
				}, scripts.set(key, resource));
			}
		}
		function getResource(type, currentProps, pendingProps, currentResource) {
			var JSCompiler_inline_result = (JSCompiler_inline_result = rootInstanceStackCursor.current) ? getHoistableRoot(JSCompiler_inline_result) : null;
			if (!JSCompiler_inline_result) throw Error(formatProdErrorMessage(446));
			switch (type) {
				case "meta":
				case "title": return null;
				case "style": return "string" === typeof pendingProps.precedence && "string" === typeof pendingProps.href ? (pendingProps = getStyleKey(pendingProps.href), currentProps = getResourcesFromRoot(JSCompiler_inline_result).hoistableStyles, currentResource = currentProps.get(pendingProps), currentResource || (currentResource = {
					type: "style",
					instance: null,
					count: 0,
					state: null
				}, currentProps.set(pendingProps, currentResource)), currentResource) : {
					type: "void",
					instance: null,
					count: 0,
					state: null
				};
				case "link":
					if ("stylesheet" === pendingProps.rel && "string" === typeof pendingProps.href && "string" === typeof pendingProps.precedence) {
						type = getStyleKey(pendingProps.href);
						var styles$268 = getResourcesFromRoot(JSCompiler_inline_result).hoistableStyles, resource$269 = styles$268.get(type);
						resource$269 || (JSCompiler_inline_result = JSCompiler_inline_result.ownerDocument || JSCompiler_inline_result, resource$269 = {
							type: "stylesheet",
							instance: null,
							count: 0,
							state: {
								loading: 0,
								preload: null
							}
						}, styles$268.set(type, resource$269), (styles$268 = JSCompiler_inline_result.querySelector(getStylesheetSelectorFromKey(type))) ? styles$268._p || (resource$269.instance = styles$268, resource$269.state.loading = 5) : (styles$268 = preloadPropsMap.get(type), styles$268 || (styles$268 = {
							rel: "preload",
							as: "style",
							href: pendingProps.href,
							crossOrigin: pendingProps.crossOrigin,
							integrity: pendingProps.integrity,
							media: pendingProps.media,
							hrefLang: pendingProps.hrefLang,
							referrerPolicy: pendingProps.referrerPolicy
						}, preloadPropsMap.set(type, styles$268)), preloadStylesheet(JSCompiler_inline_result, type, styles$268, resource$269.state)));
						if (currentProps && null === currentResource) throw Error(formatProdErrorMessage(528, ""));
						return resource$269;
					}
					if (currentProps && null !== currentResource) throw Error(formatProdErrorMessage(529, ""));
					return null;
				case "script": return currentProps = pendingProps.async, pendingProps = pendingProps.src, "string" === typeof pendingProps && currentProps && "function" !== typeof currentProps && "symbol" !== typeof currentProps ? (pendingProps = getScriptKey(pendingProps), currentProps = getResourcesFromRoot(JSCompiler_inline_result).hoistableScripts, currentResource = currentProps.get(pendingProps), currentResource || (currentResource = {
					type: "script",
					instance: null,
					count: 0,
					state: null
				}, currentProps.set(pendingProps, currentResource)), currentResource) : {
					type: "void",
					instance: null,
					count: 0,
					state: null
				};
				default: throw Error(formatProdErrorMessage(444, type));
			}
		}
		function getStyleKey(href) {
			return "href=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(href) + "\"";
		}
		function getStylesheetSelectorFromKey(key) {
			return "link[rel=\"stylesheet\"][" + key + "]";
		}
		function stylesheetPropsFromRawProps(rawProps) {
			return assign({}, rawProps, {
				"data-precedence": rawProps.precedence,
				precedence: null
			});
		}
		function preloadStylesheet(ownerDocument, key, preloadProps, state) {
			if (key = ownerDocument.querySelector("link[rel=\"preload\"][as=\"style\"][" + key + "]")) {
				if (!0 !== key[internalLoadPendingKey]) {
					state.loading = 1;
					return;
				}
			} else key = ownerDocument.createElement("link"), key[internalLoadPendingKey] = !0, key.onload = key.onerror = clearPendingLoadOnNode.bind(null, key), setInitialProperties(key, "link", preloadProps), markNodeAsHoistable(key), ownerDocument.head.appendChild(key);
			state.preload = key;
			key.addEventListener("load", function() {
				return state.loading |= 1;
			});
			key.addEventListener("error", function() {
				return state.loading |= 2;
			});
		}
		function getScriptKey(src) {
			return "[src=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(src) + "\"]";
		}
		function getScriptSelectorFromKey(key) {
			return "script[async]" + key;
		}
		function acquireResource(hoistableRoot, resource, props) {
			resource.count++;
			if (null === resource.instance) switch (resource.type) {
				case "style":
					var instance = hoistableRoot.querySelector("style[data-href~=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(props.href) + "\"]");
					if (instance) return resource.instance = instance, markNodeAsHoistable(instance), instance;
					var styleProps = assign({}, props, {
						"data-href": props.href,
						"data-precedence": props.precedence,
						href: null,
						precedence: null
					});
					instance = (hoistableRoot.ownerDocument || hoistableRoot).createElement("style");
					markNodeAsHoistable(instance);
					setInitialProperties(instance, "style", styleProps);
					insertStylesheet(instance, props.precedence, hoistableRoot);
					return resource.instance = instance;
				case "stylesheet":
					styleProps = getStyleKey(props.href);
					var instance$274 = hoistableRoot.querySelector(getStylesheetSelectorFromKey(styleProps));
					if (instance$274) return resource.state.loading |= 4, resource.instance = instance$274, markNodeAsHoistable(instance$274), instance$274;
					instance = stylesheetPropsFromRawProps(props);
					(styleProps = preloadPropsMap.get(styleProps)) && adoptPreloadPropsForStylesheet(instance, styleProps);
					instance$274 = (hoistableRoot.ownerDocument || hoistableRoot).createElement("link");
					markNodeAsHoistable(instance$274);
					var linkInstance = instance$274;
					linkInstance._p = new Promise(function(resolve, reject) {
						linkInstance.onload = resolve;
						linkInstance.onerror = reject;
					});
					setInitialProperties(instance$274, "link", instance);
					resource.state.loading |= 4;
					insertStylesheet(instance$274, props.precedence, hoistableRoot);
					return resource.instance = instance$274;
				case "script":
					instance$274 = getScriptKey(props.src);
					if (styleProps = hoistableRoot.querySelector(getScriptSelectorFromKey(instance$274))) return resource.instance = styleProps, markNodeAsHoistable(styleProps), styleProps;
					instance = props;
					if (styleProps = preloadPropsMap.get(instance$274)) instance = assign({}, props), adoptPreloadPropsForScript(instance, styleProps);
					hoistableRoot = hoistableRoot.ownerDocument || hoistableRoot;
					styleProps = hoistableRoot.createElement("script");
					markNodeAsHoistable(styleProps);
					setInitialProperties(styleProps, "link", instance);
					hoistableRoot.head.appendChild(styleProps);
					return resource.instance = styleProps;
				case "void": return null;
				default: throw Error(formatProdErrorMessage(443, resource.type));
			}
			else "stylesheet" === resource.type && 0 === (resource.state.loading & 4) && (instance = resource.instance, resource.state.loading |= 4, insertStylesheet(instance, props.precedence, hoistableRoot));
			return resource.instance;
		}
		function insertStylesheet(instance, precedence, root) {
			for (var nodes = root.querySelectorAll("link[rel=\"stylesheet\"][data-precedence],style[data-precedence]"), last = nodes.length ? nodes[nodes.length - 1] : null, prior = last, i = 0; i < nodes.length; i++) {
				var node = nodes[i];
				if (node.dataset.precedence === precedence) prior = node;
				else if (prior !== last) break;
			}
			prior ? prior.parentNode.insertBefore(instance, prior.nextSibling) : (precedence = 9 === root.nodeType ? root.head : root, precedence.insertBefore(instance, precedence.firstChild));
		}
		function adoptPreloadPropsForStylesheet(stylesheetProps, preloadProps) {
			stylesheetProps.crossOrigin ??= preloadProps.crossOrigin;
			stylesheetProps.referrerPolicy ??= preloadProps.referrerPolicy;
			stylesheetProps.title ??= preloadProps.title;
		}
		function adoptPreloadPropsForScript(scriptProps, preloadProps) {
			scriptProps.crossOrigin ??= preloadProps.crossOrigin;
			scriptProps.referrerPolicy ??= preloadProps.referrerPolicy;
			scriptProps.integrity ??= preloadProps.integrity;
		}
		var tagCaches = null;
		function getHydratableHoistableCache(type, keyAttribute, ownerDocument) {
			if (null === tagCaches) {
				var cache = new Map();
				var caches = tagCaches = new Map();
				caches.set(ownerDocument, cache);
			} else caches = tagCaches, cache = caches.get(ownerDocument), cache || (cache = new Map(), caches.set(ownerDocument, cache));
			if (cache.has(type)) return cache;
			cache.set(type, null);
			ownerDocument = ownerDocument.getElementsByTagName(type);
			for (caches = 0; caches < ownerDocument.length; caches++) {
				var node = ownerDocument[caches];
				if (!(node[internalHoistableMarker] || node[internalInstanceKey] || "link" === type && "stylesheet" === node.getAttribute("rel")) && "http://www.w3.org/2000/svg" !== node.namespaceURI) {
					var nodeKey = node.getAttribute(keyAttribute) || "";
					nodeKey = type + nodeKey;
					var existing = cache.get(nodeKey);
					existing ? existing.push(node) : cache.set(nodeKey, [node]);
				}
			}
			return cache;
		}
		function mountHoistable(hoistableRoot, type, instance) {
			hoistableRoot = hoistableRoot.ownerDocument || hoistableRoot;
			hoistableRoot.head.insertBefore(instance, "title" === type ? hoistableRoot.querySelector("head > title") : null);
		}
		function isHostHoistableType(type, props, hostContext) {
			if (1 === hostContext || null != props.itemProp) return !1;
			switch (type) {
				case "meta":
				case "title": return !0;
				case "style":
					if ("string" !== typeof props.precedence || "string" !== typeof props.href || "" === props.href) break;
					return !0;
				case "link":
					if ("string" !== typeof props.rel || "string" !== typeof props.href || "" === props.href || props.onLoad || props.onError) break;
					switch (props.rel) {
						case "stylesheet": return type = props.disabled, "string" === typeof props.precedence && null == type;
						default: return !0;
					}
				case "script": if (props.async && "function" !== typeof props.async && "symbol" !== typeof props.async && !props.onLoad && !props.onError && props.src && "string" === typeof props.src) return !0;
			}
			return !1;
		}
		function maySuspendCommit(type, props) {
			return "img" === type && null != props.src && "" !== props.src && null == props.onLoad && "lazy" !== props.loading;
		}
		function preloadResource(resource) {
			return "stylesheet" === resource.type && 0 === (resource.state.loading & 3) ? !1 : !0;
		}
		function estimateImageBytes(instance) {
			return (instance.width || 100) * (instance.height || 100) * ("number" === typeof devicePixelRatio ? devicePixelRatio : 1) * .25;
		}
		function suspendInstance(state, instance) {
			"function" === typeof instance.decode && (state.imgCount++, instance.complete || (state.imgBytes += estimateImageBytes(instance), state.suspenseyImages.push(instance)), state = onUnsuspendImg.bind(state), instance.decode().then(state, state));
		}
		function suspendResource(state, hoistableRoot, resource, props) {
			if ("stylesheet" === resource.type && ("string" !== typeof props.media || !1 !== matchMedia(props.media).matches) && 0 === (resource.state.loading & 4)) {
				if (null === resource.instance) {
					var key = getStyleKey(props.href), instance = hoistableRoot.querySelector(getStylesheetSelectorFromKey(key));
					if (instance) {
						hoistableRoot = instance._p;
						null !== hoistableRoot && "object" === typeof hoistableRoot && "function" === typeof hoistableRoot.then && (state.count++, state = onUnsuspend.bind(state), hoistableRoot.then(state, state));
						resource.state.loading |= 4;
						resource.instance = instance;
						markNodeAsHoistable(instance);
						return;
					}
					instance = hoistableRoot.ownerDocument || hoistableRoot;
					props = stylesheetPropsFromRawProps(props);
					(key = preloadPropsMap.get(key)) && adoptPreloadPropsForStylesheet(props, key);
					instance = instance.createElement("link");
					markNodeAsHoistable(instance);
					var linkInstance = instance;
					linkInstance._p = new Promise(function(resolve, reject) {
						linkInstance.onload = resolve;
						linkInstance.onerror = reject;
					});
					setInitialProperties(instance, "link", props);
					resource.instance = instance;
				}
				null === state.stylesheets && (state.stylesheets = new Map());
				state.stylesheets.set(resource, hoistableRoot);
				(hoistableRoot = resource.state.preload) && 0 === (resource.state.loading & 3) && (state.count++, resource = onUnsuspend.bind(state), hoistableRoot.addEventListener("load", resource), hoistableRoot.addEventListener("error", resource));
			}
		}
		var estimatedBytesWithinLimit = 0;
		function waitForCommitToBeReady(state, timeoutOffset) {
			state.stylesheets && 0 === state.count && insertSuspendedStylesheets(state, state.stylesheets);
			return 0 < state.count || 0 < state.imgCount ? function(commit) {
				var stylesheetTimer = setTimeout(function() {
					state.stylesheets && insertSuspendedStylesheets(state, state.stylesheets);
					if (state.unsuspend) {
						var unsuspend = state.unsuspend;
						state.unsuspend = null;
						unsuspend();
					}
				}, 6e4 + timeoutOffset);
				0 < state.imgBytes && 0 === estimatedBytesWithinLimit && (estimatedBytesWithinLimit = 62500 * estimateBandwidth());
				var imgTimer = setTimeout(function() {
					state.waitingForImages = !1;
					if (0 === state.count && (state.stylesheets && insertSuspendedStylesheets(state, state.stylesheets), state.unsuspend)) {
						var unsuspend = state.unsuspend;
						state.unsuspend = null;
						unsuspend();
					}
				}, (state.imgBytes > estimatedBytesWithinLimit ? 50 : 800) + timeoutOffset);
				state.unsuspend = commit;
				return function() {
					state.unsuspend = null;
					clearTimeout(stylesheetTimer);
					clearTimeout(imgTimer);
				};
			} : null;
		}
		function checkIfFullyUnsuspended(state) {
			if (0 === state.count && (0 === state.imgCount || !state.waitingForImages)) {
				if (state.stylesheets) insertSuspendedStylesheets(state, state.stylesheets);
				else if (state.unsuspend) {
					var unsuspend = state.unsuspend;
					state.unsuspend = null;
					unsuspend();
				}
			}
		}
		function onUnsuspend() {
			this.count--;
			checkIfFullyUnsuspended(this);
		}
		function onUnsuspendImg() {
			this.imgCount--;
			checkIfFullyUnsuspended(this);
		}
		var precedencesByRoot = null;
		function insertSuspendedStylesheets(state, resources) {
			state.stylesheets = null;
			null !== state.unsuspend && (state.count++, precedencesByRoot = new Map(), resources.forEach(insertStylesheetIntoRoot, state), precedencesByRoot = null, onUnsuspend.call(state));
		}
		function insertStylesheetIntoRoot(root, resource) {
			if (!(resource.state.loading & 4)) {
				var precedences = precedencesByRoot.get(root);
				if (precedences) var last = precedences.get(null);
				else {
					precedences = new Map();
					precedencesByRoot.set(root, precedences);
					for (var nodes = root.querySelectorAll("link[data-precedence],style[data-precedence]"), i = 0; i < nodes.length; i++) {
						var node = nodes[i];
						if ("LINK" === node.nodeName || "not all" !== node.getAttribute("media")) precedences.set(node.dataset.precedence, node), last = node;
					}
					last && precedences.set(null, last);
				}
				nodes = resource.instance;
				node = nodes.getAttribute("data-precedence");
				i = precedences.get(node) || last;
				i === last && precedences.set(null, nodes);
				precedences.set(node, nodes);
				this.count++;
				last = onUnsuspend.bind(this);
				nodes.addEventListener("load", last);
				nodes.addEventListener("error", last);
				i ? i.parentNode.insertBefore(nodes, i.nextSibling) : (root = 9 === root.nodeType ? root.head : root, root.insertBefore(nodes, root.firstChild));
				resource.state.loading |= 4;
			}
		}
		var HostTransitionContext = {
			$$typeof: REACT_CONTEXT_TYPE,
			Provider: null,
			Consumer: null,
			_currentValue: sharedNotPendingObject,
			_currentValue2: sharedNotPendingObject,
			_threadCount: 0
		};
		function FiberRootNode(containerInfo, tag, hydrate, identifierPrefix, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator, formState) {
			this.tag = 1;
			this.containerInfo = containerInfo;
			this.pingCache = this.current = this.pendingChildren = null;
			this.timeoutHandle = -1;
			this.callbackNode = this.next = this.pendingContext = this.context = this.cancelPendingCommit = null;
			this.callbackPriority = 0;
			this.expirationTimes = createLaneMap(-1);
			this.entangledLanes = this.shellSuspendCounter = this.errorRecoveryDisabledLanes = this.expiredLanes = this.warmLanes = this.pingedLanes = this.suspendedLanes = this.pendingLanes = 0;
			this.entanglements = createLaneMap(0);
			this.hiddenUpdates = createLaneMap(null);
			this.identifierPrefix = identifierPrefix;
			this.onUncaughtError = onUncaughtError;
			this.onCaughtError = onCaughtError;
			this.onRecoverableError = onRecoverableError;
			this.pooledCache = null;
			this.pooledCacheLanes = 0;
			this.formState = formState;
			this.transitionTypes = null;
			this.incompleteTransitions = new Map();
		}
		function createFiberRoot(containerInfo, tag, hydrate, initialChildren, hydrationCallbacks, isStrictMode, identifierPrefix, formState, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator) {
			containerInfo = new FiberRootNode(containerInfo, tag, hydrate, identifierPrefix, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator, formState);
			tag = 1;
			!0 === isStrictMode && (tag |= 24);
			isStrictMode = createFiberImplClass(3, null, null, tag);
			containerInfo.current = isStrictMode;
			isStrictMode.stateNode = containerInfo;
			tag = createCache();
			tag.refCount++;
			containerInfo.pooledCache = tag;
			tag.refCount++;
			isStrictMode.memoizedState = {
				element: initialChildren,
				isDehydrated: hydrate,
				cache: tag
			};
			initializeUpdateQueue(isStrictMode);
			return containerInfo;
		}
		function getContextForSubtree(parentComponent) {
			if (!parentComponent) return emptyContextObject;
			parentComponent = emptyContextObject;
			return parentComponent;
		}
		function updateContainerImpl(rootFiber, lane, element, container, parentComponent, callback) {
			parentComponent = getContextForSubtree(parentComponent);
			null === container.context ? container.context = parentComponent : container.pendingContext = parentComponent;
			container = createUpdate(lane);
			container.payload = { element };
			callback = void 0 === callback ? null : callback;
			null !== callback && (container.callback = callback);
			element = enqueueUpdate(rootFiber, container, lane);
			null !== element && (scheduleUpdateOnFiber(element, rootFiber, lane), entangleTransitions(element, rootFiber, lane));
		}
		function markRetryLaneImpl(fiber, retryLane) {
			fiber = fiber.memoizedState;
			if (null !== fiber && null !== fiber.dehydrated) {
				var a = fiber.retryLane;
				fiber.retryLane = 0 !== a && a < retryLane ? a : retryLane;
			}
		}
		function markRetryLaneIfNotHydrated(fiber, retryLane) {
			markRetryLaneImpl(fiber, retryLane);
			(fiber = fiber.alternate) && markRetryLaneImpl(fiber, retryLane);
		}
		function attemptContinuousHydration(fiber) {
			if (13 === fiber.tag || 31 === fiber.tag) {
				var root = enqueueConcurrentRenderForLane(fiber, 67108864);
				null !== root && scheduleUpdateOnFiber(root, fiber, 67108864);
				markRetryLaneIfNotHydrated(fiber, 67108864);
			}
		}
		function attemptHydrationAtCurrentPriority(fiber) {
			if (13 === fiber.tag || 31 === fiber.tag) {
				var lane = requestUpdateLane();
				lane = getBumpedLaneForHydrationByLane(lane);
				var root = enqueueConcurrentRenderForLane(fiber, lane);
				null !== root && scheduleUpdateOnFiber(root, fiber, lane);
				markRetryLaneIfNotHydrated(fiber, lane);
			}
		}
		var _enabled = !0;
		function dispatchDiscreteEvent(domEventName, eventSystemFlags, container, nativeEvent) {
			var prevTransition = ReactSharedInternals.T;
			ReactSharedInternals.T = null;
			var previousPriority = ReactDOMSharedInternals.p;
			try {
				ReactDOMSharedInternals.p = 2, dispatchEvent(domEventName, eventSystemFlags, container, nativeEvent);
			} finally {
				ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = prevTransition;
			}
		}
		function dispatchContinuousEvent(domEventName, eventSystemFlags, container, nativeEvent) {
			var prevTransition = ReactSharedInternals.T;
			ReactSharedInternals.T = null;
			var previousPriority = ReactDOMSharedInternals.p;
			try {
				ReactDOMSharedInternals.p = 8, dispatchEvent(domEventName, eventSystemFlags, container, nativeEvent);
			} finally {
				ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = prevTransition;
			}
		}
		function dispatchEvent(domEventName, eventSystemFlags, targetContainer, nativeEvent) {
			if (_enabled) {
				var blockedOn = findInstanceBlockingEvent(nativeEvent);
				if (null === blockedOn) dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, return_targetInst, targetContainer), clearIfContinuousEvent(domEventName, nativeEvent);
				else if (queueIfContinuousEvent(blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent)) nativeEvent.stopPropagation();
				else if (clearIfContinuousEvent(domEventName, nativeEvent), eventSystemFlags & 4 && -1 < discreteReplayableEvents.indexOf(domEventName)) {
					for (; null !== blockedOn;) {
						var fiber = getInstanceFromNode(blockedOn);
						if (null !== fiber) switch (fiber.tag) {
							case 3:
								fiber = fiber.stateNode;
								if (fiber.current.memoizedState.isDehydrated) {
									var lanes = getHighestPriorityLanes(fiber.pendingLanes);
									if (0 !== lanes) {
										var root = fiber;
										root.pendingLanes |= 2;
										for (root.entangledLanes |= 2; lanes;) {
											var lane = 1 << 31 - clz32(lanes);
											root.entanglements[1] |= lane;
											lanes &= ~lane;
										}
										ensureRootIsScheduled(fiber);
										0 === (executionContext & 6) && (workInProgressRootRenderTargetTime = now() + 500, flushSyncWorkAcrossRoots_impl(0, !1));
									}
								}
								break;
							case 31:
							case 13: root = enqueueConcurrentRenderForLane(fiber, 2), null !== root && scheduleUpdateOnFiber(root, fiber, 2), flushSyncWork$1(), markRetryLaneIfNotHydrated(fiber, 2);
						}
						fiber = findInstanceBlockingEvent(nativeEvent);
						null === fiber && dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, return_targetInst, targetContainer);
						if (fiber === blockedOn) break;
						blockedOn = fiber;
					}
					null !== blockedOn && nativeEvent.stopPropagation();
				} else dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, null, targetContainer);
			}
		}
		function findInstanceBlockingEvent(nativeEvent) {
			nativeEvent = getEventTarget(nativeEvent);
			return findInstanceBlockingTarget(nativeEvent);
		}
		var return_targetInst = null;
		function findInstanceBlockingTarget(targetNode) {
			return_targetInst = null;
			targetNode = getClosestInstanceFromNode(targetNode);
			if (null !== targetNode) {
				var nearestMounted = getNearestMountedFiber(targetNode);
				if (null === nearestMounted) targetNode = null;
				else {
					var tag = nearestMounted.tag;
					if (13 === tag) {
						targetNode = getSuspenseInstanceFromFiber(nearestMounted);
						if (null !== targetNode) return targetNode;
						targetNode = null;
					} else if (31 === tag) {
						targetNode = getActivityInstanceFromFiber(nearestMounted);
						if (null !== targetNode) return targetNode;
						targetNode = null;
					} else if (3 === tag) {
						if (nearestMounted.stateNode.current.memoizedState.isDehydrated) return 3 === nearestMounted.tag ? nearestMounted.stateNode.containerInfo : null;
						targetNode = null;
					} else nearestMounted !== targetNode && (targetNode = null);
				}
			}
			return_targetInst = targetNode;
			return null;
		}
		function getEventPriority(domEventName) {
			switch (domEventName) {
				case "beforetoggle":
				case "cancel":
				case "click":
				case "close":
				case "contextmenu":
				case "copy":
				case "cut":
				case "auxclick":
				case "dblclick":
				case "dragend":
				case "dragstart":
				case "drop":
				case "focusin":
				case "focusout":
				case "input":
				case "invalid":
				case "keydown":
				case "keypress":
				case "keyup":
				case "mousedown":
				case "mouseup":
				case "paste":
				case "pause":
				case "play":
				case "pointercancel":
				case "pointerdown":
				case "pointerup":
				case "ratechange":
				case "reset":
				case "seeked":
				case "submit":
				case "toggle":
				case "touchcancel":
				case "touchend":
				case "touchstart":
				case "volumechange":
				case "change":
				case "selectionchange":
				case "textInput":
				case "compositionstart":
				case "compositionend":
				case "compositionupdate":
				case "beforeblur":
				case "afterblur":
				case "beforeinput":
				case "blur":
				case "fullscreenchange":
				case "fullscreenerror":
				case "focus":
				case "hashchange":
				case "popstate":
				case "select":
				case "selectstart": return 2;
				case "drag":
				case "dragenter":
				case "dragexit":
				case "dragleave":
				case "dragover":
				case "mousemove":
				case "mouseout":
				case "mouseover":
				case "pointermove":
				case "pointerout":
				case "pointerover":
				case "resize":
				case "scroll":
				case "touchmove":
				case "wheel":
				case "mouseenter":
				case "mouseleave":
				case "pointerenter":
				case "pointerleave": return 8;
				case "message": switch (getCurrentPriorityLevel()) {
					case ImmediatePriority: return 2;
					case UserBlockingPriority: return 8;
					case NormalPriority$1:
					case LowPriority: return 32;
					case IdlePriority: return 268435456;
					default: return 32;
				}
				default: return 32;
			}
		}
		var hasScheduledReplayAttempt = !1;
		var queuedFocus = null;
		var queuedDrag = null;
		var queuedMouse = null;
		var queuedPointers = new Map();
		var queuedPointerCaptures = new Map();
		var queuedExplicitHydrationTargets = [];
		var discreteReplayableEvents = "mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset".split(" ");
		function clearIfContinuousEvent(domEventName, nativeEvent) {
			switch (domEventName) {
				case "focusin":
				case "focusout":
					queuedFocus = null;
					break;
				case "dragenter":
				case "dragleave":
					queuedDrag = null;
					break;
				case "mouseover":
				case "mouseout":
					queuedMouse = null;
					break;
				case "pointerover":
				case "pointerout":
					queuedPointers.delete(nativeEvent.pointerId);
					break;
				case "gotpointercapture":
				case "lostpointercapture": queuedPointerCaptures.delete(nativeEvent.pointerId);
			}
		}
		function accumulateOrCreateContinuousQueuedReplayableEvent(existingQueuedEvent, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent) {
			if (null === existingQueuedEvent || existingQueuedEvent.nativeEvent !== nativeEvent) return existingQueuedEvent = {
				blockedOn,
				domEventName,
				eventSystemFlags,
				nativeEvent,
				targetContainers: [targetContainer]
			}, null !== blockedOn && (blockedOn = getInstanceFromNode(blockedOn), null !== blockedOn && attemptContinuousHydration(blockedOn)), existingQueuedEvent;
			existingQueuedEvent.eventSystemFlags |= eventSystemFlags;
			blockedOn = existingQueuedEvent.targetContainers;
			null !== targetContainer && -1 === blockedOn.indexOf(targetContainer) && blockedOn.push(targetContainer);
			return existingQueuedEvent;
		}
		function queueIfContinuousEvent(blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent) {
			switch (domEventName) {
				case "focusin": return queuedFocus = accumulateOrCreateContinuousQueuedReplayableEvent(queuedFocus, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent), !0;
				case "dragenter": return queuedDrag = accumulateOrCreateContinuousQueuedReplayableEvent(queuedDrag, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent), !0;
				case "mouseover": return queuedMouse = accumulateOrCreateContinuousQueuedReplayableEvent(queuedMouse, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent), !0;
				case "pointerover":
					var pointerId = nativeEvent.pointerId;
					queuedPointers.set(pointerId, accumulateOrCreateContinuousQueuedReplayableEvent(queuedPointers.get(pointerId) || null, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent));
					return !0;
				case "gotpointercapture": return pointerId = nativeEvent.pointerId, queuedPointerCaptures.set(pointerId, accumulateOrCreateContinuousQueuedReplayableEvent(queuedPointerCaptures.get(pointerId) || null, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent)), !0;
			}
			return !1;
		}
		function attemptExplicitHydrationTarget(queuedTarget) {
			var targetInst = getClosestInstanceFromNode(queuedTarget.target);
			if (null !== targetInst) {
				var nearestMounted = getNearestMountedFiber(targetInst);
				if (null !== nearestMounted) {
					if (targetInst = nearestMounted.tag, 13 === targetInst) {
						if (targetInst = getSuspenseInstanceFromFiber(nearestMounted), null !== targetInst) {
							queuedTarget.blockedOn = targetInst;
							runWithPriority(queuedTarget.priority, function() {
								attemptHydrationAtCurrentPriority(nearestMounted);
							});
							return;
						}
					} else if (31 === targetInst) {
						if (targetInst = getActivityInstanceFromFiber(nearestMounted), null !== targetInst) {
							queuedTarget.blockedOn = targetInst;
							runWithPriority(queuedTarget.priority, function() {
								attemptHydrationAtCurrentPriority(nearestMounted);
							});
							return;
						}
					} else if (3 === targetInst && nearestMounted.stateNode.current.memoizedState.isDehydrated) {
						queuedTarget.blockedOn = 3 === nearestMounted.tag ? nearestMounted.stateNode.containerInfo : null;
						return;
					}
				}
			}
			queuedTarget.blockedOn = null;
		}
		function attemptReplayContinuousQueuedEvent(queuedEvent) {
			if (null !== queuedEvent.blockedOn) return !1;
			for (var targetContainers = queuedEvent.targetContainers; 0 < targetContainers.length;) {
				var nextBlockedOn = findInstanceBlockingEvent(queuedEvent.nativeEvent);
				if (null === nextBlockedOn) {
					nextBlockedOn = queuedEvent.nativeEvent;
					var nativeEventClone = new nextBlockedOn.constructor(nextBlockedOn.type, nextBlockedOn);
					currentReplayingEvent = nativeEventClone;
					nextBlockedOn.target.dispatchEvent(nativeEventClone);
					currentReplayingEvent = null;
				} else return targetContainers = getInstanceFromNode(nextBlockedOn), null !== targetContainers && attemptContinuousHydration(targetContainers), queuedEvent.blockedOn = nextBlockedOn, !1;
				targetContainers.shift();
			}
			return !0;
		}
		function attemptReplayContinuousQueuedEventInMap(queuedEvent, key, map) {
			attemptReplayContinuousQueuedEvent(queuedEvent) && map.delete(key);
		}
		function replayUnblockedEvents() {
			hasScheduledReplayAttempt = !1;
			null !== queuedFocus && attemptReplayContinuousQueuedEvent(queuedFocus) && (queuedFocus = null);
			null !== queuedDrag && attemptReplayContinuousQueuedEvent(queuedDrag) && (queuedDrag = null);
			null !== queuedMouse && attemptReplayContinuousQueuedEvent(queuedMouse) && (queuedMouse = null);
			queuedPointers.forEach(attemptReplayContinuousQueuedEventInMap);
			queuedPointerCaptures.forEach(attemptReplayContinuousQueuedEventInMap);
		}
		function scheduleCallbackIfUnblocked(queuedEvent, unblocked) {
			queuedEvent.blockedOn === unblocked && (queuedEvent.blockedOn = null, hasScheduledReplayAttempt || (hasScheduledReplayAttempt = !0, Scheduler.unstable_scheduleCallback(Scheduler.unstable_NormalPriority, replayUnblockedEvents)));
		}
		var lastScheduledReplayQueue = null;
		function scheduleReplayQueueIfNeeded(formReplayingQueue) {
			lastScheduledReplayQueue !== formReplayingQueue && (lastScheduledReplayQueue = formReplayingQueue, Scheduler.unstable_scheduleCallback(Scheduler.unstable_NormalPriority, function() {
				lastScheduledReplayQueue === formReplayingQueue && (lastScheduledReplayQueue = null);
				for (var i = 0; i < formReplayingQueue.length; i += 3) {
					var form = formReplayingQueue[i], submitterOrAction = formReplayingQueue[i + 1], formData = formReplayingQueue[i + 2];
					if ("function" !== typeof submitterOrAction) if (null === findInstanceBlockingTarget(submitterOrAction || form)) continue;
					else break;
					var formInst = getInstanceFromNode(form);
					null !== formInst && (formReplayingQueue.splice(i, 3), i -= 3, startHostTransition(formInst, {
						pending: !0,
						data: formData,
						method: form.method,
						action: submitterOrAction
					}, submitterOrAction, formData));
				}
			}));
		}
		function retryIfBlockedOn(unblocked) {
			function unblock(queuedEvent) {
				return scheduleCallbackIfUnblocked(queuedEvent, unblocked);
			}
			null !== queuedFocus && scheduleCallbackIfUnblocked(queuedFocus, unblocked);
			null !== queuedDrag && scheduleCallbackIfUnblocked(queuedDrag, unblocked);
			null !== queuedMouse && scheduleCallbackIfUnblocked(queuedMouse, unblocked);
			queuedPointers.forEach(unblock);
			queuedPointerCaptures.forEach(unblock);
			for (var i = 0; i < queuedExplicitHydrationTargets.length; i++) {
				var queuedTarget = queuedExplicitHydrationTargets[i];
				queuedTarget.blockedOn === unblocked && (queuedTarget.blockedOn = null);
			}
			for (; 0 < queuedExplicitHydrationTargets.length && (i = queuedExplicitHydrationTargets[0], null === i.blockedOn);) attemptExplicitHydrationTarget(i), null === i.blockedOn && queuedExplicitHydrationTargets.shift();
			i = (unblocked.ownerDocument || unblocked).$$reactFormReplay;
			if (null != i) for (queuedTarget = 0; queuedTarget < i.length; queuedTarget += 3) {
				var form = i[queuedTarget], submitterOrAction = i[queuedTarget + 1], formProps = form[internalPropsKey] || null;
				if ("function" === typeof submitterOrAction) formProps || scheduleReplayQueueIfNeeded(i);
				else if (formProps) {
					var action = null;
					if (submitterOrAction && submitterOrAction.hasAttribute("formAction")) {
						if (form = submitterOrAction, formProps = submitterOrAction[internalPropsKey] || null) action = formProps.formAction;
						else if (null !== findInstanceBlockingTarget(form)) continue;
					} else action = formProps.action;
					"function" === typeof action ? i[queuedTarget + 1] = action : (i.splice(queuedTarget, 3), queuedTarget -= 3);
					scheduleReplayQueueIfNeeded(i);
				}
			}
		}
		function defaultOnDefaultTransitionIndicator() {
			function handleNavigate(event) {
				event.canIntercept && "react-transition" === event.info && event.intercept({
					handler: function() {
						return new Promise(function(resolve) {
							return pendingResolve = resolve;
						});
					},
					focusReset: "manual",
					scroll: "manual"
				});
			}
			function handleNavigateComplete() {
				null !== pendingResolve && (pendingResolve(), pendingResolve = null);
				isCancelled || setTimeout(startFakeNavigation, 20);
			}
			function startFakeNavigation() {
				if (!isCancelled && !navigation.transition) {
					var currentEntry = navigation.currentEntry;
					currentEntry && null != currentEntry.url && navigation.navigate(currentEntry.url, {
						state: currentEntry.getState(),
						info: "react-transition",
						history: "replace"
					});
				}
			}
			if ("object" === typeof navigation) {
				var isCancelled = !1, pendingResolve = null;
				navigation.addEventListener("navigate", handleNavigate);
				navigation.addEventListener("navigatesuccess", handleNavigateComplete);
				navigation.addEventListener("navigateerror", handleNavigateComplete);
				setTimeout(startFakeNavigation, 100);
				return function() {
					isCancelled = !0;
					navigation.removeEventListener("navigate", handleNavigate);
					navigation.removeEventListener("navigatesuccess", handleNavigateComplete);
					navigation.removeEventListener("navigateerror", handleNavigateComplete);
					null !== pendingResolve && (pendingResolve(), pendingResolve = null);
				};
			}
		}
		function ReactDOMRoot(internalRoot) {
			this._internalRoot = internalRoot;
		}
		ReactDOMHydrationRoot.prototype.render = ReactDOMRoot.prototype.render = function(children) {
			var root = this._internalRoot;
			if (null === root) throw Error(formatProdErrorMessage(409));
			var current = root.current;
			updateContainerImpl(current, requestUpdateLane(), children, root, null, null);
		};
		ReactDOMHydrationRoot.prototype.unmount = ReactDOMRoot.prototype.unmount = function() {
			var root = this._internalRoot;
			if (null !== root) {
				this._internalRoot = null;
				var container = root.containerInfo;
				updateContainerImpl(root.current, 2, null, root, null, null);
				flushSyncWork$1();
				container[internalContainerInstanceKey] = null;
			}
		};
		function ReactDOMHydrationRoot(internalRoot) {
			this._internalRoot = internalRoot;
		}
		ReactDOMHydrationRoot.prototype.unstable_scheduleHydration = function(target) {
			if (target) {
				var updatePriority = resolveUpdatePriority();
				target = {
					blockedOn: null,
					target,
					priority: updatePriority
				};
				for (var i = 0; i < queuedExplicitHydrationTargets.length && 0 !== updatePriority && updatePriority < queuedExplicitHydrationTargets[i].priority; i++);
				queuedExplicitHydrationTargets.splice(i, 0, target);
				0 === i && attemptExplicitHydrationTarget(target);
			}
		};
		var isomorphicReactPackageVersion$jscomp$inline_2043 = React.version;
		if ("19.3.1" !== isomorphicReactPackageVersion$jscomp$inline_2043) throw Error(formatProdErrorMessage(527, isomorphicReactPackageVersion$jscomp$inline_2043, "19.3.1"));
		ReactDOMSharedInternals.findDOMNode = function(componentOrElement) {
			var fiber = componentOrElement._reactInternals;
			if (void 0 === fiber) {
				if ("function" === typeof componentOrElement.render) throw Error(formatProdErrorMessage(188));
				componentOrElement = Object.keys(componentOrElement).join(",");
				throw Error(formatProdErrorMessage(268, componentOrElement));
			}
			componentOrElement = findCurrentFiberUsingSlowPath(fiber);
			componentOrElement = null !== componentOrElement ? findCurrentHostFiberImpl(componentOrElement) : null;
			componentOrElement = null === componentOrElement ? null : componentOrElement.stateNode;
			return componentOrElement;
		};
		var internals$jscomp$inline_2586 = {
			bundleType: 0,
			version: "19.3.1",
			rendererPackageName: "react-dom",
			currentDispatcherRef: ReactSharedInternals,
			reconcilerVersion: "19.3.1"
		};
		if ("undefined" !== typeof __REACT_DEVTOOLS_GLOBAL_HOOK__) {
			var hook$jscomp$inline_2587 = __REACT_DEVTOOLS_GLOBAL_HOOK__;
			if (!hook$jscomp$inline_2587.isDisabled && hook$jscomp$inline_2587.supportsFiber) try {
				rendererID = hook$jscomp$inline_2587.inject(internals$jscomp$inline_2586), injectedHook = hook$jscomp$inline_2587;
			} catch (err) {}
		}
		exports.createRoot = function(container, options) {
			if (!isValidContainer(container)) throw Error(formatProdErrorMessage(299));
			var isStrictMode = !1, identifierPrefix = "", onUncaughtError = defaultOnUncaughtError, onCaughtError = defaultOnCaughtError, onRecoverableError = defaultOnRecoverableError;
			null !== options && void 0 !== options && (!0 === options.unstable_strictMode && (isStrictMode = !0), void 0 !== options.identifierPrefix && (identifierPrefix = options.identifierPrefix), void 0 !== options.onUncaughtError && (onUncaughtError = options.onUncaughtError), void 0 !== options.onCaughtError && (onCaughtError = options.onCaughtError), void 0 !== options.onRecoverableError && (onRecoverableError = options.onRecoverableError));
			options = createFiberRoot(container, 1, !1, null, null, isStrictMode, identifierPrefix, null, onUncaughtError, onCaughtError, onRecoverableError, defaultOnDefaultTransitionIndicator);
			container[internalContainerInstanceKey] = options.current;
			listenToAllSupportedEvents(container);
			return new ReactDOMRoot(options);
		};
	}));
	//#endregion
	//#region node_modules/.pnpm/react-dom@19.3.1_react@19.3.1/node_modules/react-dom/client.js
	var require_client = __commonJSMin(((exports, module) => {
		function checkDCE() {
			if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ === "undefined" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE !== "function") return;
			try {
				__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(checkDCE);
			} catch (err) {
				console.error(err);
			}
		}
		checkDCE();
		module.exports = require_react_dom_client_production();
	}));
	//#endregion
	//#region src/model/fields.ts
	function text(value) {
		return typeof value === "string" && value.length > 0 ? value : void 0;
	}
	function asRecord(value) {
		if (typeof value !== "object" || value === null || Array.isArray(value)) return void 0;
		return value;
	}
	function toMoment(raw) {
		if (typeof raw !== "string" || raw.length === 0) return null;
		const ms = Date.parse(raw);
		return Number.isNaN(ms) ? null : new Date(ms);
	}
	function toEpoch(raw) {
		if (typeof raw === "number" && Number.isFinite(raw)) return raw;
		if (typeof raw === "string" && raw.length > 0) {
			const ms = Date.parse(raw);
			if (!Number.isNaN(ms)) return ms;
		}
		return null;
	}
	function happenedAt(moment, at) {
		return moment !== null && moment.getTime() <= at.getTime();
	}
	function cutAt(moment, at) {
		return happenedAt(moment, at) ? moment : null;
	}
	function writtenBy(moment, at) {
		return moment === null || moment.getTime() <= at.getTime();
	}
	function secondsBetween(from, to) {
		if (from === null || to === null) return null;
		return Math.round((to.getTime() - from.getTime()) / 1e3);
	}
	function field(key, value) {
		const out = {};
		if (value !== void 0 && value !== null) out[key] = value;
		return out;
	}
	//#endregion
	//#region src/model/graph.ts
	function depthsOf(ids, up) {
		const inside = new Set(ids);
		const depth = new Map();
		const walking = new Set();
		const walk = (id) => {
			const held = depth.get(id);
			if (held !== void 0) return held;
			if (walking.has(id)) return 0;
			walking.add(id);
			let deepest = 0;
			for (const prerequisite of up.get(id) ?? []) {
				if (!inside.has(prerequisite)) continue;
				deepest = Math.max(deepest, walk(prerequisite) + 1);
			}
			walking.delete(id);
			depth.set(id, deepest);
			return deepest;
		};
		for (const id of ids) walk(id);
		return depth;
	}
	function readGraph(nodes) {
		const depends = new Map();
		for (const node of nodes) depends.set(node.id, node.dependencies);
		const depth = depthsOf(nodes.map((node) => node.id), depends);
		let maxDepth = -1;
		for (const node of nodes) maxDepth = Math.max(maxDepth, depth.get(node.id) ?? 0);
		const layers = [];
		for (let level = 0; level <= maxDepth; level += 1) layers.push([]);
		for (const node of nodes) layers[depth.get(node.id) ?? 0]?.push(node);
		const edges = [];
		for (const node of nodes) {
			const to = node.id;
			for (const from of node.dependencies) {
				if (!depends.has(from)) continue;
				edges.push({
					from,
					to,
					span: (depth.get(to) ?? 0) - (depth.get(from) ?? 0)
				});
			}
		}
		return {
			layers,
			maxDepth,
			edges
		};
	}
	function readDeps(node) {
		if (node.ready) return {
			ready: true,
			count: null
		};
		if (node.state !== "todo" || node.running || node.openDependencies.length === 0) return null;
		return {
			ready: false,
			count: node.openDependencies.length
		};
	}
	//#endregion
	//#region src/model/instructions.ts
	const RESTING_STATES = new Set(["idle", "archived"]);
	function readInstructions(source, cycleById, at) {
		const out = [];
		for (const entry of source) {
			const saidAt = cutAt(toMoment(entry.at), at);
			if (saidAt === null) continue;
			const closedAt = cutAt(toMoment(entry.resolved_at), at);
			const recordState = text(entry.state);
			const scope = text(entry.scope);
			const cycleId = text(entry.cycle) ?? null;
			const standing = recordState === "live" && closedAt === null;
			const inScope = scope === "cycle" && cycleId !== null ? cycleById[cycleId] === void 0 ? true : !RESTING_STATES.has(cycleById[cycleId].state) : true;
			const text_ = text(entry.text);
			const note = text(entry.note);
			out.push({
				id: text(entry.id) ?? "",
				saidAt,
				closedAt,
				cycleId,
				standing,
				inScope,
				inForce: standing && inScope,
				...field("text", text_),
				...field("note", note),
				...field("recordState", recordState),
				...field("scope", scope)
			});
		}
		return out;
	}
	function groupInstructions(cycles, entries) {
		const groups = new Map();
		const group = (key) => {
			const held = groups.get(key);
			if (held !== void 0) return held;
			const fresh = [];
			groups.set(key, fresh);
			return fresh;
		};
		group("global");
		for (const cycle of cycles) group(`cycle:${cycle.id}`);
		group("cycle:");
		for (const entry of entries) group(entry.scope === "cycle" ? entry.cycleId === null ? "cycle:" : `cycle:${entry.cycleId}` : "global").push(entry);
		const order = [
			"global",
			...[...groups.keys()].filter((key) => key.startsWith("cycle:") && key !== "cycle:"),
			"cycle:"
		];
		const out = [];
		for (const key of order) {
			const held = groups.get(key);
			if (held === void 0 || held.length === 0) continue;
			held.sort((left, right) => {
				const byForce = (left.inForce ? 0 : 1) - (right.inForce ? 0 : 1);
				if (byForce !== 0) return byForce;
				return (right.saidAt?.getTime() ?? 0) - (left.saidAt?.getTime() ?? 0);
			});
			out.push({
				key,
				entries: held
			});
		}
		return out;
	}
	//#endregion
	//#region src/model/pool.ts
	const WEIGHT_LIMIT = "issue_pool_weight_limit";
	const SEVERITY_RANK = {
		P0: 0,
		P1: 1,
		P2: 2,
		P3: 3
	};
	const GROUPS = [
		{
			key: "open",
			standing: true
		},
		{
			key: "acknowledged",
			standing: true
		},
		{
			key: "rejected",
			standing: false
		},
		{
			key: "resolved",
			standing: false
		}
	];
	function readPool(cycles, issues, weights, at) {
		const line = readLine(cycles);
		const rows = [];
		const piles = new Map();
		const pileOf = (state) => {
			const known = piles.get(state);
			if (known !== void 0) return known;
			const made = [];
			piles.set(state, made);
			return made;
		};
		const countOf = (state) => piles.get(state)?.length ?? 0;
		for (const entry of Object.values(issues)) {
			const discoveredAt = cutAt(toMoment(entry.discovered), at);
			if (discoveredAt === null) continue;
			const written = toMoment(entry.updated_at);
			const updatedAt = cutAt(written, at);
			const recordStatus = text(entry.status);
			const severity = text(entry.severity);
			const decision = text(entry.decision);
			const id = text(entry.id) ?? "";
			const payable = decision !== "external";
			const row = {
				id,
				weight: weightOf$1(weights, severity),
				status: statusOf(recordStatus, written, at),
				discoveredAt,
				updatedAt,
				checkCount: typeof entry.check_count === "number" ? entry.check_count : null,
				files: [...entry.files ?? []],
				payable,
				...field("title", text(entry.title)),
				...field("severity", severity),
				...field("recordStatus", recordStatus),
				...field("module", text(entry.module)),
				...field("source", text(entry.source)),
				...field("decision", decision),
				...field("description", text(entry.description)),
				...field("suggestion", text(entry.suggestion)),
				...field("reason", text(entry.reason)),
				...field("planPath", text(entry.plan_path))
			};
			rows.push(row);
			pileOf(row.status).push(row);
		}
		const groups = [];
		for (const pile of GROUPS) {
			const entries = [...piles.get(pile.key) ?? []].sort(pile.standing ? standingOrder : closedOrder);
			if (entries.length === 0) continue;
			groups.push({
				key: pile.key,
				standing: pile.standing,
				entries,
				count: entries.length,
				weight: weights === null ? null : sumWeight(entries)
			});
		}
		const standing = [...piles.get("open") ?? [], ...piles.get("acknowledged") ?? []];
		const census = {
			total: rows.length,
			standing: standing.length,
			open: countOf("open"),
			acknowledged: countOf("acknowledged"),
			rejected: countOf("rejected"),
			resolved: countOf("resolved")
		};
		return {
			line,
			weights,
			rows,
			groups,
			standing,
			weight: weights === null ? null : sumWeight(standing),
			census
		};
	}
	function weightOf$1(weights, severity) {
		if (weights === null) return null;
		if (severity === void 0) return 0;
		return weights[severity] ?? 0;
	}
	function readLine(cycles) {
		for (const cycle of cycles) {
			const held = cycle.policies?.[WEIGHT_LIMIT];
			if (typeof held === "number") return held;
		}
		return null;
	}
	function statusOf(recordStatus, written, at) {
		if (recordStatus === void 0 || !writtenBy(written, at)) return "open";
		return recordStatus === "acknowledged" || recordStatus === "rejected" || recordStatus === "resolved" ? recordStatus : "open";
	}
	function standingOrder(left, right) {
		const rank = SEVERITY_RANK[left.severity ?? ""] ?? 9;
		const other = SEVERITY_RANK[right.severity ?? ""] ?? 9;
		if (rank !== other) return rank - other;
		return (left.discoveredAt?.getTime() ?? 0) - (right.discoveredAt?.getTime() ?? 0);
	}
	function closedOrder(left, right) {
		return touchedAt(right) - touchedAt(left);
	}
	function touchedAt(row) {
		return (row.updatedAt ?? row.discoveredAt)?.getTime() ?? 0;
	}
	function sumWeight(entries) {
		let total = 0;
		for (const entry of entries) {
			if (!entry.payable) continue;
			if (entry.weight === null) return null;
			total += entry.weight;
		}
		return total;
	}
	//#endregion
	//#region src/model/spark.ts
	const RANK = {
		open: 0,
		promoted: 1,
		dropped: 2
	};
	function stateOf$1(raw) {
		return raw === "promoted" || raw === "dropped" ? raw : "open";
	}
	function readSparks(sparks, at) {
		const rows = [];
		for (const entry of Object.values(sparks)) {
			const id = text(entry.id) ?? "";
			const state = stateOf$1(text(entry.status));
			rows.push({
				id,
				state,
				createdAt: cutAt(toMoment(entry.created_at), at),
				...field("title", text(entry.title)),
				...field("note", text(entry.note)),
				...field("promotedTo", state === "promoted" ? text(entry.promoted_to) : void 0)
			});
		}
		const counts = {
			open: 0,
			promoted: 0,
			dropped: 0
		};
		for (const row of rows) counts[row.state] += 1;
		const census = {
			total: rows.length,
			...counts
		};
		return {
			rows: rows.map((row, index) => ({
				row,
				index
			})).sort((left, right) => RANK[left.row.state] - RANK[right.row.state] || (right.row.createdAt?.getTime() ?? 0) - (left.row.createdAt?.getTime() ?? 0) || left.index - right.index).map((cell) => cell.row),
			census
		};
	}
	//#endregion
	//#region src/model/reading.ts
	function classify(node) {
		if (node.state === "completed") return "completed";
		if (node.state === "shelved") return "shelved";
		if (node.running) return "running";
		return node.ready ? "ready" : "blocked";
	}
	function bucketOf(node) {
		if (node.gate !== null) return node.gate.kind === "shelved" ? "shelved" : "gate";
		const kind = classify(node);
		if (kind === "shelved") return "shelved";
		if (kind === "running") return "run";
		return kind === "completed" ? "done" : "todo";
	}
	function rankOf(node) {
		const bucket = bucketOf(node);
		if (bucket === "gate" || bucket === "shelved") return 0;
		if (bucket === "run") return 1;
		if (bucket === "done") return 4;
		return classify(node) === "ready" ? 2 : 3;
	}
	function ownersOf(node) {
		const owners = [...node.ownedBy];
		for (const holder of node.heldBy) if (!owners.includes(holder)) owners.push(holder);
		return owners;
	}
	function belongsTo(node, cycleId) {
		return node.ownedBy.includes(cycleId) || node.heldBy.includes(cycleId);
	}
	function dispatchCycleOf(node) {
		const owners = ownersOf(node);
		return owners[owners.length - 1] ?? null;
	}
	function everySourceIs(reading, state) {
		const states = Object.values(reading.sources);
		return states.length > 0 && states.every((one) => one === state);
	}
	function nodesOf(key, cycle, project) {
		const mine = (list) => cycle === null ? list : list.filter((node) => belongsTo(node, cycle.id));
		if (key === "shelved") return mine(project.columns.shelved);
		if (key === "run") return mine(project.columns.running);
		if (key === "ready") return mine(project.columns.ready);
		if (key === "wait") return mine(project.columns.blocked);
		return mine(project.columns.completed).slice().sort((left, right) => (right.completedAt?.getTime() ?? 0) - (left.completedAt?.getTime() ?? 0));
	}
	//#endregion
	//#region src/model/project.ts
	const PARKED_RESULTS = new Set(["failed", "stopped"]);
	function readProject(input) {
		const at = input.at;
		if (!(at instanceof Date) || Number.isNaN(at.getTime())) throw new TypeError("read at: the input is not a moment");
		const cut = input.cycles.map((cycle) => cutCycle(cycle, at, input.defaultWhenShelved));
		const nodes = readFacts(input.nodes, cut, at).map((item) => readNode(item, at));
		const nodeById = Object.fromEntries(nodes.map((node) => [node.id, node]));
		const cycles = cut.map((item) => finishCycle(item, nodes, nodeById));
		const cycleById = Object.fromEntries(cycles.map((cycle) => [cycle.id, cycle]));
		const unassigned = nodes.filter((node) => node.state !== "completed" && ownersOf(node).length === 0);
		return {
			at,
			nodes,
			nodeById,
			columns: columnsOf(nodes),
			unassigned,
			cycles,
			cycleById,
			instructions: readInstructions(input.instructions, cycleById, at),
			graph: readGraph(nodes),
			pool: readPool(input.cycles, input.issues, input.poolWeights ?? null, at),
			sparks: readSparks(input.sparks, at)
		};
	}
	function cutCycle(cycle, at, defaultWhenShelved) {
		const id = text(cycle.id) ?? "";
		const steps = [];
		const path = [];
		for (const step of cycle.path ?? []) {
			const cut = cutStep(step, id, at);
			if (cut === null) continue;
			steps.push(cut);
			if (cut.reading.endedAt !== null) path.push(cut.reading);
		}
		const holding = readHolding(cycle, at);
		const whenShelved = text(cycle.policies?.when_shelved) ?? defaultWhenShelved;
		return {
			id,
			title: text(cycle.title),
			whenShelved,
			nodes: subgraphOf(cycle),
			paused: cycle.paused === true,
			holding,
			path,
			lastStep: path.length > 0 ? path[path.length - 1] ?? null : null,
			steps
		};
	}
	function subgraphOf(cycle) {
		const nodes = cycle.nodes;
		if (!Array.isArray(nodes)) return [];
		const out = [];
		for (const id of nodes) if (typeof id === "string" && id !== "" && !out.includes(id)) out.push(id);
		return out;
	}
	function readHolding(cycle, at) {
		const id = text(cycle.id) ?? "";
		const out = [];
		for (const entry of cycle.holding ?? []) {
			const holding = holdingOf(entry, at);
			if (holding !== null) out.push({
				cycleId: id,
				holding
			});
		}
		if (out.length > 0) return out;
		const current = text(cycle.current_node);
		if (current === void 0) return out;
		const startedAt = toMoment(cycle.current_started_at);
		if (startedAt !== null && !happenedAt(startedAt, at)) return out;
		return [{
			cycleId: id,
			holding: {
				nodeId: current,
				since: startedAt
			}
		}];
	}
	function holdingOf(entry, at) {
		if (typeof entry === "string") return entry.length > 0 ? {
			nodeId: entry,
			since: null
		} : null;
		if (typeof entry !== "object" || entry === null) return null;
		const fields = entry;
		const nodeId = text(fields.id);
		if (nodeId === void 0) return null;
		const since = toMoment(fields.since);
		if (since !== null && !happenedAt(since, at)) return null;
		return {
			nodeId,
			since
		};
	}
	function cutStep(step, cycleId, at) {
		const rawStart = toMoment(step.started_at);
		const rawEnd = toMoment(step.ended_at);
		if (!(rawStart !== null ? happenedAt(rawStart, at) : rawEnd === null || happenedAt(rawEnd, at))) return null;
		const startedAt = cutAt(rawStart, at);
		const endedAt = cutAt(rawEnd, at);
		const nodeId = text(step.node) ?? null;
		const result = text(step.result);
		return {
			nodeId,
			reading: {
				cycleId,
				startedAt,
				endedAt,
				seconds: secondsBetween(startedAt, endedAt),
				...field("node", nodeId),
				...field("result", result)
			}
		};
	}
	function stateOf(node, lastVerdict, at) {
		const word = text(node.status);
		const wordAtCut = writtenBy(toMoment(node.updated_at), at);
		if (cutAt(toMoment(node.completed_at), at) !== null) return "completed";
		if (toMoment(node.completed_at) === null && word === "completed" && wordAtCut) return "completed";
		if (wordAtCut && word === "shelved") return "shelved";
		if (wordAtCut && word === "todo") return "todo";
		return lastVerdict !== void 0 && PARKED_RESULTS.has(lastVerdict.result ?? "") ? "shelved" : "todo";
	}
	function readFacts(source, cut, at) {
		const stepsOf = new Map();
		const walkedBy = new Map();
		const ownedBy = new Map();
		const heldOf = new Map();
		for (const cycle of cut) {
			for (const nodeId of cycle.nodes) collect(ownedBy, nodeId, cycle.id);
			for (const step of cycle.steps) {
				if (step.nodeId === null) continue;
				collect(stepsOf, step.nodeId, step.reading);
				const walkers = walkedBy.get(step.nodeId);
				if (walkers === void 0) walkedBy.set(step.nodeId, [cycle.id]);
				else if (!walkers.includes(cycle.id)) walkers.push(cycle.id);
			}
			for (const holding of cycle.holding) collect(heldOf, holding.holding.nodeId, holding);
		}
		const seeds = Object.entries(source).map(([id, node]) => {
			const steps = stepsOf.get(id) ?? [];
			const firstStep = steps[0];
			let lastVerdict;
			for (const step of steps) if (step.endedAt !== null) lastVerdict = step;
			return {
				id,
				node,
				state: stateOf(node, lastVerdict, at),
				steps,
				walkedBy: walkedBy.get(id) ?? [],
				ownedBy: ownedBy.get(id) ?? [],
				held: heldOf.get(id) ?? [],
				firstStep,
				lastVerdict
			};
		});
		const completed = new Set(seeds.filter((seed) => seed.state === "completed").map((seed) => seed.id));
		const dependents = new Map();
		for (const [id, node] of Object.entries(source)) for (const dependency of node.dependencies ?? []) collect(dependents, dependency, id);
		const seedById = new Map(seeds.map((seed) => [seed.id, seed]));
		return seeds.map((seed) => ({
			...seed,
			dependentPickedUpAt: pickedUpAtOf(seed.id, dependents, seedById),
			openDependencies: (seed.node.dependencies ?? []).filter((dependency) => !completed.has(dependency))
		}));
	}
	function pickedUpAtOf(id, dependents, seedById) {
		let earliest = null;
		for (const dependent of dependents.get(id) ?? []) {
			const seed = seedById.get(dependent);
			if (seed === void 0) continue;
			const moments = [];
			if (seed.firstStep?.startedAt != null) moments.push(seed.firstStep.startedAt);
			for (const item of seed.held) if (item.holding.since !== null) moments.push(item.holding.since);
			for (const moment of moments) if (earliest === null || moment.getTime() < earliest.getTime()) earliest = moment;
		}
		return earliest;
	}
	function readNode(facts, at) {
		const { id, node, state, steps, held, ownedBy, firstStep, lastVerdict, dependentPickedUpAt, openDependencies } = facts;
		const completedAt = cutAt(toMoment(node.completed_at), at);
		const approvedAt = cutAt(toMoment(node.approved_at), at);
		const startedAt = firstStep?.startedAt ?? null;
		const endedAt = firstStep?.endedAt ?? null;
		const heldByIDs = [];
		const holdMoments = [];
		for (const item of held) {
			if (!heldByIDs.includes(item.cycleId)) heldByIDs.push(item.cycleId);
			if (item.holding.since !== null) holdMoments.push(item.holding.since);
		}
		const running = state === "todo" && heldByIDs.length > 0;
		const recordStatus = text(node.status);
		const mode = text(node.mode);
		const title = text(node.title);
		const session = text(node.dsh_session);
		const insertedBy = text(node.inserted_by);
		const parkedSince = state === "shelved" && lastVerdict !== void 0 ? lastVerdict.endedAt : null;
		const gate = gateOf({
			state,
			mode,
			parkedSince,
			startedAt,
			completedAt,
			approvedAt,
			dependentPickedUpAt
		});
		const heldSince = holdMoments.length > 0 ? new Date(Math.min(...holdMoments.map((d) => d.getTime()))) : null;
		const createdAt = cutAt(toMoment(node.created_at), at);
		let stampAt;
		let stampKind;
		if (gate !== null && gate.since !== null) {
			stampAt = gate.since;
			stampKind = gate.kind === "shelved" ? "shelved" : gate.kind === "checkpoint" ? "delivered" : "started";
		} else if (heldSince !== null) {
			stampAt = heldSince;
			stampKind = "started";
		} else if (endedAt !== null) {
			stampAt = endedAt;
			stampKind = "delivered";
		} else if (completedAt !== null) {
			stampAt = completedAt;
			stampKind = "delivered";
		} else {
			stampAt = createdAt;
			stampKind = "added";
		}
		const checkpointAhead = mode === "checkpoint" && gate === null && state !== "completed";
		return {
			id,
			state,
			running,
			ready: state === "todo" && openDependencies.length === 0 && !running,
			dependencies: [...node.dependencies ?? []],
			openDependencies,
			heldBy: heldByIDs,
			ownedBy: [...ownedBy],
			heldSince,
			createdAt,
			completedAt,
			approvedAt,
			startedAt,
			endedAt,
			seconds: firstStep?.seconds ?? null,
			elapsedSeconds: running && startedAt !== null ? secondsBetween(startedAt, at) : null,
			parkedSince,
			steps,
			cycleIds: [...facts.walkedBy],
			gate,
			stampAt,
			stampKind,
			checkpointAhead,
			...field("title", title),
			...field("recordStatus", recordStatus),
			...field("mode", mode),
			...field("session", session),
			...field("insertedBy", insertedBy)
		};
	}
	function gateOf(facts) {
		if (facts.state === "shelved") return {
			kind: "shelved",
			since: facts.parkedSince
		};
		if (facts.mode === "manual" && facts.state !== "completed") return {
			kind: "manual",
			since: facts.startedAt
		};
		const walkedPast = facts.completedAt !== null && facts.dependentPickedUpAt !== null && facts.dependentPickedUpAt.getTime() >= facts.completedAt.getTime();
		if (facts.mode === "checkpoint" && facts.state === "completed" && !approvedDelivery(facts.completedAt, facts.approvedAt) && !walkedPast) return {
			kind: "checkpoint",
			since: facts.completedAt
		};
		return null;
	}
	function approvedDelivery(completedAt, approvedAt) {
		if (completedAt === null || approvedAt === null) return false;
		return approvedAt.getTime() >= completedAt.getTime();
	}
	function cycleStateOf(cycle, nodeById) {
		if (cycle.paused) return "paused";
		if (cycleArchived(cycle, nodeById)) return "archived";
		if (cycle.holding.length > 0) return "running";
		if (cycleWaiting(cycle, nodeById)) return "waiting";
		return "idle";
	}
	function cycleArchived(cycle, nodeById) {
		if (cycle.holding.length > 0) return false;
		if (cycle.nodes.length > 0) return cycleUnfinished(cycle, nodeById).length === 0;
		if (cycle.path.length === 0) return false;
		return cycle.path.every((step) => {
			const node = step.node === void 0 ? void 0 : nodeById[step.node];
			return node === void 0 ? true : node.state === "completed";
		});
	}
	function cycleUnfinished(cycle, nodeById) {
		return cycle.nodes.filter((id) => {
			const node = nodeById[id];
			return node === void 0 ? false : node.state !== "completed";
		});
	}
	function cycleWaiting(cycle, nodeById) {
		const last = cycle.lastStep;
		if (last === null || last.node === void 0) return false;
		const node = nodeById[last.node];
		if (node === void 0) return false;
		if (node.gate?.kind === "checkpoint") return true;
		return last.result !== "completed" && cycle.whenShelved !== "continue" && node.state === "shelved";
	}
	function finishCycle(cycle, nodes, nodeById) {
		const parked = nodes.filter((node) => node.state === "shelved" && belongsTo(node, cycle.id)).map((node) => node.id);
		return {
			id: cycle.id,
			state: cycleStateOf(cycle, nodeById),
			holding: cycle.holding.map((item) => item.holding),
			path: cycle.path,
			lastStep: cycle.lastStep,
			parked,
			...field("title", cycle.title)
		};
	}
	function columnsOf(nodes) {
		const completed = [];
		const running = [];
		const shelved = [];
		const todo = [];
		const ready = [];
		const blocked = [];
		for (const node of nodes) switch (classify(node)) {
			case "completed":
				completed.push(node);
				break;
			case "shelved":
				shelved.push(node);
				break;
			case "running":
				running.push(node);
				break;
			case "ready":
				todo.push(node);
				ready.push(node);
				break;
			case "blocked":
				todo.push(node);
				blocked.push(node);
		}
		return {
			completed,
			running,
			shelved,
			todo,
			ready,
			blocked
		};
	}
	function collect(into, key, value) {
		const known = into.get(key);
		if (known === void 0) into.set(key, [value]);
		else known.push(value);
	}
	//#endregion
	//#region src/model/sessions.ts
	const NOTE_SUFFIX = ".json";
	function refsOf(note, kind) {
		const list = note[kind];
		return Array.isArray(list) ? list : [];
	}
	function latestOfKind(note, kind) {
		const held = asRecord(note);
		if (held === void 0) return void 0;
		let best;
		for (const entry of refsOf(held, kind)) {
			const ref = asRecord(entry);
			if (ref === void 0) continue;
			const session = ref.session;
			if (typeof session !== "string" || session.length === 0) continue;
			const at = typeof ref.at === "string" ? ref.at : "";
			if (best === void 0 || at >= best.at) best = {
				session,
				at
			};
		}
		return best?.session;
	}
	function runSessionOf(note) {
		return latestOfKind(note, "run");
	}
	function bornInSessionOf(note) {
		return latestOfKind(note, "discussion");
	}
	function readKind(notes, pick) {
		const out = {};
		for (const [name, raw] of Object.entries(notes)) {
			if (!name.endsWith(NOTE_SUFFIX)) continue;
			const nodeId = name.slice(0, -5);
			if (nodeId.length === 0) continue;
			let held;
			try {
				held = JSON.parse(raw);
			} catch {
				continue;
			}
			const session = pick(held);
			if (session !== void 0) out[nodeId] = session;
		}
		return out;
	}
	function readSessions(notes) {
		return readKind(notes, runSessionOf);
	}
	function readBirthplaces(notes) {
		return readKind(notes, bornInSessionOf);
	}
	function strandedCycleOf(node, claims, sessions, alive, known) {
		if (!node.running) return null;
		if (alive === null) return null;
		const claim = claims[node.id];
		if (claim === void 0 || claim.length === 0) return null;
		const session = sessions[node.id];
		if (session === void 0 || session.length === 0) return null;
		if (!known.has(session)) return null;
		return alive.has(session) ? null : claim;
	}
	//#endregion
	//#region src/model/brief.ts
	const PROCESS_ROWS = new Set([
		"think",
		"read",
		"write",
		"run",
		"dispatch",
		"fail",
		"tool"
	]);
	const BRIEF_HEAD = 160;
	function activityOf(name) {
		if (name === "read") return "read";
		if (name === "read_image") return "readImage";
		if (name === "grep" || name === "glob" || name.endsWith("_inspect")) return "search";
		if (name === "write") return "write";
		if (name === "edit" || name === "apply_patch") return "edit";
		if ([
			"bash",
			"pwsh",
			"exec_command",
			"write_stdin"
		].includes(name) || name.startsWith("terminal_")) return "commands";
		if (name === "run_code") return "code";
		if (name === "web_search") return "webSearch";
		if (name === "web_fetch") return "webFetch";
		if (name === "subagent" || name.startsWith("subagent_") || name === "ralph") return "subagents";
		if ([
			"todo_write",
			"create_goal",
			"update_goal",
			"get_goal"
		].includes(name)) return "plan";
		if (name === "ask_user_question" || name === "request_user_input") return "questions";
		return "tools";
	}
	function nowOf(row) {
		if (row.name !== void 0) return activityOf(row.name);
		if (row.kind === "run") return "commands";
		return null;
	}
	function headOf(full) {
		const flat = full.replace(/\s+/gu, " ").trim();
		if (flat.length <= BRIEF_HEAD) return flat;
		const cut = flat.slice(0, BRIEF_HEAD);
		const last = cut.charCodeAt(cut.length - 1);
		return last >= 55296 && last <= 56319 ? cut.slice(0, -1) : cut;
	}
	function replyTextOf(row) {
		return row.live === true ? headOf(row.full) : row.text;
	}
	function briefRowsOf(input) {
		const { rows, running } = input;
		const out = [];
		const seen = new Set();
		const keyOf = (kind, first, index) => {
			let key = first?.at === void 0 ? `${kind}:live:${index}` : `${kind}:${first.at}`;
			while (seen.has(key)) key = `${key}+`;
			seen.add(key);
			return key;
		};
		let index = 0;
		while (index < rows.length) {
			const row = rows[index];
			if (row === void 0) break;
			if (row.kind === "input") {
				index += 1;
				continue;
			}
			if (row.kind === "output") {
				out.push({
					kind: "reply",
					key: keyOf("reply", row, index),
					from: index,
					to: index,
					text: replyTextOf(row)
				});
				index += 1;
				continue;
			}
			let end = index;
			while (end + 1 < rows.length) {
				const next = rows[end + 1];
				if (next === void 0 || !PROCESS_ROWS.has(next.kind)) break;
				end += 1;
			}
			out.push(stepOf(rows, index, end, running, keyOf("step", rows[index], index)));
			index = end + 1;
		}
		return out;
	}
	function stepOf(rows, from, to, running, key) {
		const ranked = new Map();
		const counted = new Set();
		for (let at = from; at <= to; at++) {
			const row = rows[at];
			if (row === void 0 || row.name === void 0) continue;
			if (row.callId !== void 0) {
				if (counted.has(row.callId)) continue;
				counted.add(row.callId);
			}
			const category = activityOf(row.name);
			const held = ranked.get(category);
			if (held === void 0) ranked.set(category, {
				count: 1,
				first: at
			});
			else held.count += 1;
		}
		const categories = [...ranked.entries()].sort((left, right) => right[1].count - left[1].count || left[1].first - right[1].first).map(([category]) => category);
		const open = running && to === rows.length - 1;
		const last = rows[to];
		return {
			kind: "step",
			key,
			from,
			to,
			categories,
			open,
			now: open && last !== void 0 ? nowOf(last) : null
		};
	}
	//#endregion
	//#region src/model/overview-fold.ts
	function callKindOf(name) {
		switch (activityOf(name)) {
			case "read":
			case "readImage": return "read";
			case "write":
			case "edit": return "write";
			case "commands":
			case "code": return "run";
			case "subagents": return "dispatch";
			default: return "tool";
		}
	}
	function subjectOf(kind, name, args) {
		const path = text(args?.file_path) ?? text(args?.path);
		if (kind === "read" || kind === "write") return path ?? name;
		if (kind === "run") return text(args?.command) ?? name;
		if (kind === "dispatch") return text(args?.description) ?? text(args?.name) ?? name;
		return text(args?.word) ?? text(args?.description) ?? name;
	}
	function firstSentence(full) {
		for (let at = 0; at < full.length; at++) {
			const mark = full[at];
			if (mark === "\n" || mark === "\r") return full.slice(0, at);
			if (mark === "。" || mark === "！" || mark === "？") return full.slice(0, at + 1);
			if (mark === "." || mark === "!" || mark === "?") {
				const after = at + 1 < full.length ? full[at + 1] : " ";
				if (after === " " || after === "	") return full.slice(0, at + 1);
			}
		}
		return full;
	}
	function pushRow(rows, kind, full, at) {
		if (full === void 0 || full.length === 0) return;
		const cut = firstSentence(full);
		if (cut.length === 0) return;
		rows.push({
			kind,
			text: cut,
			full,
			...at === void 0 ? {} : { at }
		});
	}
	const LIVE_TAIL_LIMIT = 120;
	function tailOf(buffer, limit) {
		let cut = buffer.length;
		while (cut > 0) {
			const start = buffer.lastIndexOf("\n", cut - 1) + 1;
			const line = buffer.slice(start, cut).replace(/\s+/gu, " ").trim();
			if (line.length > 0) {
				if (line.length <= limit) return line;
				const tail = line.slice(-limit);
				const head = tail.charCodeAt(0);
				const next = tail.charCodeAt(1);
				return (head >= 55296 && head <= 56319 ? !(next >= 56320 && next <= 57343) : head >= 56320 && head <= 57343) ? tail.slice(1) : tail;
			}
			cut = start === 0 ? 0 : start - 1;
		}
		return "";
	}
	function liveRowsOf(events) {
		let think = "";
		let spoken = "";
		let attempt;
		for (const event of events ?? []) {
			if (text(event.type) !== "assistant/live-chunk") continue;
			const data = asRecord(event.data);
			if (data === void 0) continue;
			if (data.attemptId !== attempt) {
				attempt = data.attemptId;
				think = "";
				spoken = "";
			}
			const chunk = asRecord(data.chunk);
			const kind = text(chunk?.type);
			const delta = typeof chunk?.text === "string" ? chunk.text : "";
			if (delta.length === 0) continue;
			if (kind === "reasoning-delta") think += delta;
			else if (kind === "text-delta") spoken += delta;
		}
		const rows = [];
		const thinkTail = tailOf(think, LIVE_TAIL_LIMIT);
		if (thinkTail.length > 0) rows.push({
			kind: "think",
			text: thinkTail,
			full: think,
			live: true
		});
		const spokenTail = tailOf(spoken, LIVE_TAIL_LIMIT);
		if (spokenTail.length > 0) rows.push({
			kind: "output",
			text: spokenTail,
			full: spoken,
			live: true
		});
		return rows;
	}
	function contentTextOf(message) {
		const content = message?.content;
		if (!Array.isArray(content)) return void 0;
		const parts = [];
		for (const block of content) {
			const held = asRecord(block);
			if (held?.type === "text" && typeof held.text === "string" && held.text.length > 0) parts.push(held.text);
		}
		return parts.length > 0 ? parts.join("\n") : void 0;
	}
	function foldAssistant(data, rows, at) {
		const content = asRecord(data?.message)?.content;
		if (!Array.isArray(content)) return;
		const thinking = [];
		const spoken = [];
		for (const block of content) {
			const held = asRecord(block);
			const blockText = typeof held?.text === "string" ? held.text : "";
			if (held?.type === "reasoning" && blockText.length > 0) thinking.push(blockText);
			if (held?.type === "text" && blockText.length > 0) spoken.push(blockText);
		}
		pushRow(rows, "think", thinking.length > 0 ? thinking.join("\n") : void 0, at);
		pushRow(rows, "output", spoken.length > 0 ? spoken.join("\n") : void 0, at);
	}
	function foldInput(data, rows, at) {
		if (text(asRecord(data?.source)?.kind) !== "user") return;
		pushRow(rows, "input", contentTextOf(data), at);
	}
	function parseArguments(raw) {
		if (typeof raw !== "string" || raw.length === 0) return void 0;
		try {
			return asRecord(JSON.parse(raw));
		} catch {
			return;
		}
	}
	function foldCall(data, rows, runCalls, at) {
		const name = text(data?.name);
		if (name === void 0) return;
		const kind = callKindOf(name);
		const callId = text(data?.callId);
		if (kind === "run" && callId !== void 0) runCalls.add(callId);
		const subject = subjectOf(kind, name, parseArguments(data?.arguments));
		const cut = firstSentence(subject);
		if (cut.length === 0) return;
		rows.push({
			kind,
			text: cut,
			full: subject,
			name,
			...callId === void 0 ? {} : { callId },
			...at === void 0 ? {} : { at }
		});
	}
	function foldResult(data, rows, runCalls, at) {
		const message = asRecord(data?.message);
		const error = asRecord(data?.error);
		if (error !== void 0) {
			pushRow(rows, "fail", text(error.reason) ?? contentTextOf(message) ?? text(error.code) ?? text(error.name), at);
			return;
		}
		const callId = text(message?.toolCallId) ?? text(asRecord(message?.source)?.callId);
		if (callId === void 0 || !runCalls.has(callId)) return;
		pushRow(rows, "run", contentTextOf(message), at);
	}
	const ACTIVATION_MARKER = /^started (?:continued )?subagent (\S+)/;
	function activationTokenOf(data) {
		const named = text(asRecord(data?.meta)?.name);
		if (named !== void 0) return named;
		const spelled = contentTextOf(asRecord(data?.message));
		if (spelled === void 0) return void 0;
		return ACTIVATION_MARKER.exec(spelled)?.[1];
	}
	function dispatchAnchorsOf(events) {
		const dispatches = new Set();
		const continued = new Map();
		const byName = new Map();
		const catalogued = new Set();
		for (const event of events ?? []) {
			const type = text(event.type);
			const data = asRecord(event.data);
			if (type === "tool/call") {
				const name = text(data?.name);
				if (name === void 0 || activityOf(name) !== "subagents") continue;
				const callId = text(data?.callId);
				if (callId === void 0) continue;
				dispatches.add(callId);
				if (name !== "subagent_continue") continue;
				const childId = text(parseArguments(data?.arguments)?.sessionId);
				if (childId !== void 0) continued.set(callId, childId);
				continue;
			}
			if (type !== "subagent/catalog") continue;
			const childId = text(data?.childId);
			if (childId === void 0) continue;
			catalogued.add(childId);
			const name = text(data?.name);
			if (name === void 0) continue;
			const named = byName.get(name);
			if (named === void 0) byName.set(name, [childId]);
			else named.push(childId);
		}
		const tokens = new Map();
		for (const event of events ?? []) {
			if (text(event.type) !== "tool/result") continue;
			const data = asRecord(event.data);
			const message = asRecord(data?.message);
			const callId = text(message?.toolCallId) ?? text(asRecord(message?.source)?.callId);
			if (callId === void 0 || !dispatches.has(callId)) continue;
			if (asRecord(data?.error) !== void 0 || message?.isError === true) continue;
			const token = activationTokenOf(data);
			if (token === void 0) continue;
			const held = tokens.get(callId);
			if (held === void 0) tokens.set(callId, new Set([token]));
			else held.add(token);
		}
		const anchors = new Map();
		const chained = new Set();
		for (const [callId, held] of tokens) for (const token of held) for (const childId of byName.get(token) ?? (catalogued.has(token) ? [token] : [])) {
			if (!anchors.has(childId)) anchors.set(childId, callId);
			chained.add(callId);
		}
		for (const [callId, childId] of continued) {
			if (chained.has(callId) || anchors.has(childId)) continue;
			anchors.set(childId, callId);
		}
		return anchors;
	}
	function foldRows(events) {
		const rows = [];
		const runCalls = new Set();
		for (const event of events ?? []) {
			const type = text(event.type);
			if (type === void 0) continue;
			const data = asRecord(event.data);
			const at = typeof event.time === "number" && Number.isFinite(event.time) ? event.time : void 0;
			if (type === "user/message") foldInput(data, rows, at);
			else if (type === "assistant/message") foldAssistant(data, rows, at);
			else if (type === "tool/call") foldCall(data, rows, runCalls, at);
			else if (type === "tool/result") foldResult(data, rows, runCalls, at);
		}
		return rows;
	}
	function capped(rows, capacity) {
		if (typeof capacity !== "number" || !Number.isSafeInteger(capacity) || capacity <= 0) return rows;
		return rows.length > capacity ? rows.slice(rows.length - capacity) : rows;
	}
	//#endregion
	//#region src/model/overview/per-session.ts
	function rowsOf(snapshot) {
		return asRecord(snapshot.byId) ?? {};
	}
	function listedIds(snapshot) {
		if (!Array.isArray(snapshot.ids)) return [];
		return snapshot.ids.filter((id) => typeof id === "string" && id.length > 0);
	}
	function atOf(raw) {
		const ms = toEpoch(raw);
		return ms === null ? null : new Date(ms);
	}
	const NOTHING_DERIVED = {
		startedAt: null,
		endedAt: null,
		turnedAt: null,
		ending: void 0
	};
	function derivedAll(events) {
		const derived = {};
		for (const [id, list] of Object.entries(events ?? {})) derived[id] = derivedOf(list);
		return derived;
	}
	function derivedOf(events) {
		let low;
		let high;
		let turnedAt = null;
		let ending;
		for (const event of events ?? []) {
			const time = event.time;
			if (typeof time === "number" && Number.isFinite(time)) {
				if (low === void 0 || time < low) low = time;
				if (high === void 0 || time > high) high = time;
			}
			if (text(event.type) !== "turn/end") continue;
			if (typeof time === "number" && Number.isFinite(time)) turnedAt = time;
			const reason = asRecord(asRecord(event.data)?.reason);
			const kind = text(reason?.kind);
			if (kind === void 0) continue;
			const cause = kind === "aborted" ? text(asRecord(reason?.reason)?.kind) : void 0;
			ending = cause === void 0 ? { kind } : {
				kind,
				cause
			};
		}
		return {
			startedAt: low === void 0 ? null : new Date(low),
			endedAt: high === void 0 ? null : new Date(high),
			turnedAt,
			ending
		};
	}
	function derivedIn(derived, id) {
		return derived[id] ?? NOTHING_DERIVED;
	}
	function foldsOnce(events) {
		const memo = new Map();
		return (id) => {
			const held = memo.get(id);
			if (held !== void 0) return held;
			const rows = foldRows(events?.[id]);
			memo.set(id, rows);
			return rows;
		};
	}
	function childLinksOf(rows) {
		const of = new Map();
		const ids = [];
		for (const [id, row] of Object.entries(rows)) {
			const parent = row?.parentId;
			if (typeof parent !== "string" || parent.length === 0) continue;
			ids.push(id);
			const held = of.get(parent);
			if (held === void 0) of.set(parent, new Set([id]));
			else held.add(id);
		}
		return {
			of,
			ids
		};
	}
	function rowIdsOf(order, links) {
		return [...new Set([...order, ...links.ids])];
	}
	//#endregion
	//#region src/model/overview/judgement.ts
	function readJudgement(input) {
		const nodeOf = {};
		for (const [nodeId, session] of Object.entries(input.sessions)) nodeOf[session] = nodeId;
		const stranded = input.stranded ?? {};
		const handed = input.handed ?? {};
		const cells = {};
		const ids = new Set(Object.keys(input.nodes));
		for (const nodeId of Object.values(nodeOf)) ids.add(nodeId);
		for (const id of ids) {
			const node = input.nodes[id];
			cells[id] = {
				waiting: node?.gate?.kind === "checkpoint" || node?.gate?.kind === "shelved" || node?.gate?.kind === "manual" && node.running !== true,
				delivered: node?.state === "completed",
				held: node?.running === true,
				handed: Object.hasOwn(handed, id),
				stranded: Object.hasOwn(stranded, id)
			};
		}
		const panelSession = text(input.panelSession);
		const project = Object.values(input.nodes);
		const pipelineDeliveredOn = panelSession !== void 0 && project.length > 0 && project.every((node) => node.state === "completed") && cellOf({
			nodeOf,
			cells,
			pipelineDeliveredOn: null,
			owed: []
		}, panelSession)?.delivered !== true ? panelSession : null;
		const owed = [];
		for (const [session, nodeId] of Object.entries(nodeOf)) if (cells[nodeId]?.delivered !== true) owed.push(session);
		for (const session of input.owedSessions ?? []) if (typeof session === "string" && session.length > 0 && !owed.includes(session)) owed.push(session);
		return {
			nodeOf,
			cells,
			pipelineDeliveredOn,
			owed
		};
	}
	function sessionsWhere(judgement, pick) {
		const out = new Set();
		for (const [session, nodeId] of Object.entries(judgement?.nodeOf ?? {})) {
			const cell = judgement?.cells[nodeId];
			if (cell !== void 0 && pick(cell)) out.add(session);
		}
		return out;
	}
	function owedSessions(judgement) {
		return judgement?.owed ?? [];
	}
	function cellOf(judgement, id) {
		const node = nodeIdOf(judgement, id);
		return node === void 0 ? void 0 : judgement?.cells[node];
	}
	function nodeIdOf(judgement, id) {
		return judgement?.nodeOf[id];
	}
	function strandedOf(judgement, id) {
		return cellOf(judgement, id)?.stranded === true;
	}
	//#endregion
	//#region src/model/overview/state.ts
	function cutShortOf(ending) {
		return ending !== void 0 && ending.kind !== "completed";
	}
	function verdictOf(input) {
		if (input.cell?.waiting === true && input.settled) return "waiting";
		if (input.delivered && input.settled) return "delivered";
		if (!input.settled || !input.owed) return null;
		const ending = input.ending;
		if (ending === void 0) return input.moving ? null : input.cell?.stranded === true ? "alert" : null;
		if (input.cell?.handed === true) return null;
		if (cutShortOf(ending)) return "alert";
		if (input.moving) return null;
		if (input.cell === void 0) return null;
		return input.yielding ? null : "alert";
	}
	function factsOf(input) {
		const ending = input.ending === void 0 ? {} : { ending: input.ending };
		const settled = input.settled ? { settled: true } : {};
		const verdict = verdictOf(input);
		if (verdict === "waiting") return {
			...settled,
			...ending,
			waiting: true
		};
		if (verdict === "delivered") return {
			...settled,
			...ending,
			delivered: true
		};
		if (verdict === "alert") return {
			...settled,
			...ending,
			alert: true
		};
		return {
			...settled,
			...ending
		};
	}
	function debtOf(id, held, judgement) {
		return held.has(id) || strandedOf(judgement, id);
	}
	function isLegOf(id, named) {
		return named !== void 0 && named.has(id);
	}
	function atGateOf(id, waiting, rows) {
		return waiting.has(id) && rows[id]?.running !== true;
	}
	function leftOf(id, delivered, waiting, rows) {
		return delivered.has(id) && !atGateOf(id, waiting, rows);
	}
	function yieldingOf(id, rowIds, rows, links, named, derived) {
		const spoken = derivedIn(derived, id).turnedAt;
		const mine = links.of.get(id);
		if (mine === void 0) return false;
		for (const child of rowIds) {
			if (child === id || isLegOf(child, named) || !mine.has(child)) continue;
			if (rows[child]?.running === true) return true;
			const ended = derivedIn(derived, child).turnedAt;
			if (ended !== null && (spoken === null || ended >= spoken)) return true;
		}
		return false;
	}
	function ofThisLineOf(id, mainId, order, named, links) {
		return mainId !== void 0 && links.of.get(mainId)?.has(id) === true || (named === void 0 ? order.includes(id) : named.has(id));
	}
	function supersededByOf(id, mainId, order, named, links, derived) {
		const end = derivedIn(derived, id).endedAt;
		if (end === null) return false;
		for (const other of order) {
			if (other === id || other === mainId || !ofThisLineOf(other, mainId, order, named, links)) continue;
			const start = derivedIn(derived, other).startedAt;
			if (start !== null && start.getTime() > end.getTime()) return true;
		}
		return false;
	}
	function movingOf(movingLegs, kids, named, order, rows) {
		return movingLegs.length > 0 || kids.length > 0 || (named === void 0 ? order : [...named]).some((id) => rows[id]?.running === true);
	}
	function ownMovingOf(kids) {
		return kids.length > 0;
	}
	function owesOf(id, judgement, undelivered, rows, waiting) {
		return judgement === void 0 ? rows[id]?.running === true : undelivered.has(id) || rows[id]?.running === true || atGateOf(id, waiting, rows);
	}
	//#endregion
	//#region src/model/overview/window.ts
	const WEIGHT_LIGHT = "light";
	const MODE_UNWRITTEN = "auto";
	function weightOf(node) {
		if (node === void 0) return null;
		return text(node.weight) === WEIGHT_LIGHT ? "light" : "standard";
	}
	function modeOf(node) {
		if (node === void 0) return null;
		return text(node.mode) ?? MODE_UNWRITTEN;
	}
	function dispatchLabelOf(row) {
		const label = text(asRecord(asRecord(row.projectionValues)?.subagent)?.label)?.trim();
		return label === void 0 || label.length === 0 ? null : label;
	}
	function titleOf(row, node) {
		return text(node?.title) ?? dispatchLabelOf(row) ?? text(row.displayTitle) ?? null;
	}
	function windowOf(id, row, node, derived, folded, capacity, live, at) {
		const startedAt = derived.startedAt;
		return {
			id,
			title: titleOf(row, node),
			weight: weightOf(node),
			mode: modeOf(node),
			...field("insertedBy", text(node?.inserted_by)),
			startedAt,
			elapsedSeconds: secondsBetween(startedAt, row.running === true ? at : derived.endedAt),
			rows: [...capped(folded, capacity), ...liveRowsOf(live)]
		};
	}
	function nodeForOf(id, judgement, nodes) {
		const node = nodeIdOf(judgement, id);
		return node === void 0 ? void 0 : nodes?.[node];
	}
	function windowFor(id, stock) {
		return windowOf(id, stock.rows[id] ?? { id }, nodeForOf(id, stock.judgement, stock.nodes), derivedIn(stock.derived, id), stock.folded(id), stock.capacity, stock.live?.[id], stock.at);
	}
	//#endregion
	//#region src/model/overview/seats.ts
	function seatKindsOf(mainId, rowIds, rows, links, named, undelivered, mainWindowDebt, judgement, derived) {
		const kids = [];
		const movingLegs = [];
		const ghosts = [];
		if (mainId !== void 0) {
			const mine = links.of.get(mainId);
			for (const id of rowIds) {
				if (id === mainId) continue;
				const row = rows[id];
				if (row === void 0) continue;
				const parentedByMain = mine?.has(id) === true;
				if (row.running !== true) {
					if (undelivered.has(id)) ghosts.push(id);
					else if (parentedByMain && mainWindowDebt && cutShortOf(derivedIn(derived, id).ending)) ghosts.push(id);
					continue;
				}
				if (isLegOf(id, named)) {
					movingLegs.push(id);
					continue;
				}
				if (parentedByMain) kids.push(id);
			}
		}
		for (const id of undelivered) {
			if (id === mainId || rows[id] !== void 0) continue;
			if (nodeIdOf(judgement, id) === void 0) continue;
			ghosts.push(id);
		}
		return {
			kids,
			movingLegs,
			ghosts
		};
	}
	function standingOf(ghosts, mainId, order, named, links, derived, moving) {
		return ghosts.filter((id) => !supersededByOf(id, mainId, order, named, links, derived) && (isLegOf(id, named) || !moving));
	}
	function aStepOf(id, named, judgement, undelivered, rows, waiting, mainId, self) {
		return isLegOf(id, named) && (owesOf(id, judgement, undelivered, rows, waiting) || id === mainId || id === self);
	}
	function legIdsOf(rowIds, undelivered, named, judgement, rows, waiting, mainId, self) {
		const legIds = [];
		for (const id of rowIds) {
			if (!aStepOf(id, named, judgement, undelivered, rows, waiting, mainId, self) || legIds.includes(id)) continue;
			legIds.push(id);
		}
		for (const id of undelivered) {
			if (legIds.includes(id) || !isLegOf(id, named)) continue;
			legIds.push(id);
		}
		return legIds;
	}
	function childSeatsOf(kids, standing, named, rowIds, stock) {
		const seats = [];
		for (const id of kids) {
			const window = windowFor(id, stock);
			if (window.title === null && window.rows.length === 0) continue;
			const ending = derivedIn(stock.derived, id).ending;
			seats.push(ending === void 0 ? window : {
				...window,
				ending
			});
		}
		for (const id of standing) {
			if (isLegOf(id, named)) continue;
			const window = windowFor(id, stock);
			if (window.title === null && window.rows.length === 0) continue;
			const ending = derivedIn(stock.derived, id).ending;
			const verdict = verdictOf({
				cell: cellOf(stock.judgement, id),
				settled: true,
				delivered: false,
				owed: true,
				moving: false,
				yielding: yieldingOf(id, rowIds, stock.rows, stock.links, named, stock.derived),
				ending
			});
			seats.push({
				...window,
				settled: true,
				...verdict === "waiting" ? { waiting: true } : verdict === "alert" ? { alert: true } : {},
				...ending === void 0 ? {} : { ending }
			});
		}
		return seats;
	}
	function legsOf(legIds, named, rowIds, delivered, undelivered, stock) {
		return legIds.map((id) => {
			const window = windowFor(id, stock);
			const leg = {
				id,
				title: window.title,
				rows: window.rows.length,
				readable: stock.rows[id] !== void 0
			};
			const mine = stock.links.of.get(id);
			const moving = mine !== void 0 && [...mine].some((child) => !isLegOf(child, named) && stock.rows[child]?.running === true);
			const verdict = verdictOf({
				cell: cellOf(stock.judgement, id),
				settled: stock.rows[id]?.running !== true,
				delivered: delivered.has(id),
				owed: undelivered.has(id),
				moving,
				yielding: yieldingOf(id, rowIds, stock.rows, stock.links, named, stock.derived),
				ending: derivedIn(stock.derived, id).ending
			});
			if (verdict === "waiting") return {
				...leg,
				waiting: true
			};
			return verdict === "alert" ? {
				...leg,
				alert: true
			} : leg;
		});
	}
	//#endregion
	//#region src/model/overview-main.ts
	function mainViewOf(rows) {
		for (const row of Object.values(rows)) {
			const count = asRecord(row?.retainedBy)?.mainView;
			if (typeof count !== "number" || count <= 0) continue;
			const id = row?.id;
			if (typeof id === "string" && id.length > 0) return id;
		}
	}
	function pipelineOf(input) {
		if (!Array.isArray(input.pipelineSessions)) return void 0;
		const named = new Set();
		for (const id of input.pipelineSessions) if (typeof id === "string" && id.length > 0) named.add(id);
		return named;
	}
	function movedAtOf(row) {
		return toEpoch(row?.updatedAt) ?? 0;
	}
	function latestOf(ids, rows, order) {
		let best;
		let bestMoment = Number.NEGATIVE_INFINITY;
		let bestAt = Number.NEGATIVE_INFINITY;
		for (const id of ids) {
			const moment = movedAtOf(rows[id]);
			const at = order.indexOf(id);
			if (best === void 0 || moment > bestMoment || moment === bestMoment && at > bestAt) {
				best = id;
				bestMoment = moment;
				bestAt = at;
			}
		}
		return best;
	}
	function mainIdOf(input, rows, order, held, left) {
		const shown = text(input.shownSession);
		if (shown !== void 0 && rows[shown] !== void 0) return {
			id: shown,
			from: "pick"
		};
		const named = pipelineOf(input);
		if (named === void 0) {
			const marker = mainViewOf(rows);
			return marker === void 0 ? void 0 : {
				id: marker,
				from: "view"
			};
		}
		const candidates = [...named].filter((id) => rows[id] !== void 0);
		const self = text(input.ownSession);
		if (self !== void 0 && named.has(self)) {
			if (rows[self] === void 0) return void 0;
			const worked = candidates.some((id) => id !== self && rows[id]?.running === true);
			if (!(left(self) && worked)) return {
				id: self,
				from: "seat"
			};
		}
		const liveId = latestOf(candidates.filter((id) => held.has(id) && rows[id]?.running === true), rows, order);
		if (liveId !== void 0) return {
			id: liveId,
			from: "line"
		};
		const stuckId = latestOf(candidates.filter((id) => held.has(id) && !left(id)), rows, order);
		if (stuckId !== void 0) return {
			id: stuckId,
			from: "line"
		};
		const runningId = latestOf(candidates.filter((id) => rows[id]?.running === true), rows, order);
		if (runningId !== void 0) return {
			id: runningId,
			from: "line"
		};
		const last = latestOf(candidates, rows, order);
		return last === void 0 ? void 0 : {
			id: last,
			from: "line"
		};
	}
	//#endregion
	//#region src/model/overview.ts
	function readOverview(input) {
		const rows = rowsOf(input.sessions);
		const order = listedIds(input.sessions);
		const named = pipelineOf(input);
		const at = atOf(input.at);
		const judgement = input.judgement;
		const held = sessionsWhere(judgement, (cell) => cell.held);
		const waiting = sessionsWhere(judgement, (cell) => cell.waiting);
		const delivered = new Set(sessionsWhere(judgement, (cell) => cell.delivered));
		const deliveredOn = judgement?.pipelineDeliveredOn;
		if (deliveredOn !== null && deliveredOn !== void 0) delivered.add(deliveredOn);
		const derived = derivedAll(input.events);
		const folded = foldsOnce(input.events);
		const links = childLinksOf(rows);
		const stock = {
			rows,
			links,
			judgement,
			nodes: input.nodes,
			capacity: input.capacity,
			live: input.live,
			at,
			derived,
			folded
		};
		const left = (id) => leftOf(id, delivered, waiting, rows);
		const choice = mainIdOf(input, rows, order, held, left);
		const mainId = choice?.id;
		const main = mainId === void 0 ? void 0 : rows[mainId];
		const undelivered = new Set(owedSessions(judgement));
		const rowIds = rowIdsOf(order, links);
		const mainWindowDebt = mainId === void 0 ? false : debtOf(mainId, held, judgement);
		const { kids, movingLegs, ghosts } = seatKindsOf(mainId, rowIds, rows, links, named, undelivered, mainWindowDebt, judgement, derived);
		const moving = movingOf(movingLegs, kids, named, order, rows);
		const ownMoving = ownMovingOf(kids);
		const standing = standingOf(ghosts, mainId, order, named, links, derived, moving);
		const legIds = legIdsOf(rowIds, undelivered, named, judgement, rows, waiting, mainId, text(input.ownSession));
		const mainWindow = main === void 0 || mainId === void 0 ? null : {
			...windowFor(mainId, stock),
			...factsOf({
				cell: cellOf(judgement, mainId),
				settled: main.running !== true,
				delivered: delivered.has(mainId),
				owed: mainWindowDebt,
				moving: ownMoving,
				yielding: yieldingOf(mainId, rowIds, rows, links, named, derived),
				ending: derivedIn(derived, mainId).ending
			})
		};
		const anchors = dispatchAnchorsOf(mainId === void 0 ? void 0 : input.events?.[mainId]);
		const seats = childSeatsOf(kids, standing, named, rowIds, stock);
		const drawn = seats.slice(-5);
		const legs = legsOf(legIds, named, rowIds, delivered, undelivered, stock);
		const mainChildIds = mainId === void 0 ? [] : [...links.of.get(mainId) ?? []];
		return {
			main: mainWindow,
			mainFrom: mainWindow === null || choice === void 0 ? null : choice.from,
			children: drawn.map((window) => {
				const dispatchCallId = anchors.get(window.id);
				return dispatchCallId === void 0 ? window : {
					...window,
					dispatchCallId
				};
			}),
			mainChildIds,
			legs,
			hiddenChildren: seats.length - drawn.length
		};
	}
	//#endregion
	//#region src/model/milestones.ts
	function ownershipOf(project, archived) {
		const over = new Set(archived.map((cycle) => cycle.id));
		const ofCell = new Map();
		for (const cycle of archived) for (const node of project.nodes) {
			if (ofCell.has(node.id) || !node.ownedBy.includes(cycle.id)) continue;
			if (!node.ownedBy.every((id) => over.has(id))) continue;
			ofCell.set(node.id, cycle.id);
		}
		const colorsIn = (cycleId) => project.nodes.some((node) => node.ownedBy.includes(cycleId));
		for (const cycle of archived) {
			if (colorsIn(cycle.id)) continue;
			for (const step of cycle.path) {
				const id = step.node;
				if (id === void 0 || ofCell.has(id)) continue;
				const node = project.nodeById[id];
				if (node === void 0 || node.ownedBy.length > 0) continue;
				if (!node.cycleIds.every((walker) => over.has(walker))) continue;
				ofCell.set(id, cycle.id);
			}
		}
		const work = [];
		for (const cycle of archived) {
			const nodeIds = project.nodes.filter((node) => ofCell.get(node.id) === cycle.id).map((node) => node.id);
			if (nodeIds.length === 0) continue;
			work.push({
				cycleId: cycle.id,
				nodeIds,
				...measuredOf(nodeIds, project)
			});
		}
		return {
			work,
			ofCell
		};
	}
	function measuredOf(nodeIds, project) {
		let total = 0;
		let measuredCells = 0;
		for (const id of nodeIds) {
			const seconds = project.nodeById[id]?.seconds ?? null;
			if (seconds === null) continue;
			total += seconds;
			measuredCells += 1;
		}
		return {
			seconds: measuredCells === 0 ? null : total,
			measuredCells
		};
	}
	function foldOf(project) {
		const archived = project.cycles.filter((cycle) => cycle.state === "archived");
		if (archived.length === 0) return {
			milestones: [],
			work: []
		};
		const { work, ofCell } = ownershipOf(project, archived);
		const byId = new Map(archived.map((cycle) => [cycle.id, cycle]));
		const up = new Map();
		const down = new Map();
		const add = (into, key, value) => {
			const held = into.get(key);
			if (held === void 0) into.set(key, [value]);
			else if (!held.includes(value)) held.push(value);
		};
		for (const edge of project.graph.edges) {
			const waiting = ofCell.get(edge.to);
			const owed = ofCell.get(edge.from);
			if (waiting !== void 0 && waiting !== owed) add(up, waiting, edge.from);
			if (owed !== void 0 && owed !== waiting) add(down, owed, edge.to);
		}
		const milestones = [];
		for (const line of work) {
			const cycle = byId.get(line.cycleId);
			if (cycle === void 0) continue;
			milestones.push({
				cycleId: cycle.id,
				nodeIds: line.nodeIds,
				count: line.nodeIds.length,
				completedAt: lastDeliveryOf(line.nodeIds, project),
				seconds: line.seconds,
				up: up.get(cycle.id) ?? [],
				down: down.get(cycle.id) ?? [],
				...field("title", cycle.title)
			});
		}
		return {
			milestones,
			work
		};
	}
	function readMilestones(project) {
		return foldOf(project).milestones;
	}
	function lastDeliveryOf(nodeIds, project) {
		let last = null;
		for (const id of nodeIds) {
			const at = project.nodeById[id]?.completedAt ?? null;
			if (at !== null && (last === null || at.getTime() > last.getTime())) last = at;
		}
		return last;
	}
	function byDelivery(milestones) {
		return [...milestones].sort((left, right) => {
			if (left.completedAt === null || right.completedAt === null) return left.completedAt === right.completedAt ? 0 : left.completedAt === null ? 1 : -1;
			return right.completedAt.getTime() - left.completedAt.getTime();
		});
	}
	function readAchievements(project) {
		const { milestones, work } = foldOf(project);
		const ordered = byDelivery(milestones);
		let nodes = 0;
		let measured = 0;
		let measuredLines = 0;
		let measuredCells = 0;
		for (const line of work) {
			nodes += line.nodeIds.length;
			measuredCells += line.measuredCells;
			if (line.seconds === null) continue;
			measured += line.seconds;
			measuredLines += 1;
		}
		return {
			milestones: ordered,
			achievements: ordered.length,
			nodes,
			seconds: measuredCells === 0 ? null : measured,
			measuredLines,
			measuredCells
		};
	}
	//#endregion
	//#region src/model/format.ts
	function two(n) {
		return (n < 10 ? "0" : "") + String(n);
	}
	function clock(moment) {
		return moment ? `${two(moment.getHours())}:${two(moment.getMinutes())}` : "--";
	}
	function elapsedParts(seconds) {
		if (seconds === null || seconds < 0) return null;
		const whole = Math.floor(seconds);
		if (whole < 60) return {
			unit: "seconds",
			value: whole,
			rest: 0
		};
		if (whole < 3600) return {
			unit: "minutes",
			value: Math.floor(whole / 60),
			rest: whole % 60
		};
		return {
			unit: "hours",
			value: Math.floor(whole / 3600),
			rest: Math.floor(whole % 3600 / 60)
		};
	}
	function dayParts(moment, at) {
		if (moment === null) return null;
		const today = new Date(at.getFullYear(), at.getMonth(), at.getDate());
		const then = new Date(moment.getFullYear(), moment.getMonth(), moment.getDate());
		const diff = Math.round((today.getTime() - then.getTime()) / 864e5);
		if (diff === 0) return { unit: "today" };
		if (diff === 1) return { unit: "yesterday" };
		if (diff === 2) return { unit: "before-yesterday" };
		return {
			unit: "date",
			month: moment.getMonth() + 1,
			day: moment.getDate()
		};
	}
	function ageParts(moment, at) {
		if (moment === null) return null;
		const seconds = Math.floor((at.getTime() - moment.getTime()) / 1e3);
		if (seconds < 0) return null;
		if (seconds < 60) return {
			unit: "now",
			value: 0
		};
		if (seconds < 3600) return {
			unit: "minutes",
			value: Math.floor(seconds / 60)
		};
		if (seconds < 86400) return {
			unit: "hours",
			value: Math.floor(seconds / 3600)
		};
		const days = Math.floor(seconds / 86400);
		if (days < 30) return {
			unit: "days",
			value: days
		};
		if (days < 365) return {
			unit: "months",
			value: Math.floor(days / 30)
		};
		return {
			unit: "years",
			value: Math.floor(days / 365)
		};
	}
	//#endregion
	//#region src/client/store.ts
	var import_react = __toESM(require_react(), 1);
	var import_client = require_client();
	function createStore(initial, same = Object.is) {
		const listeners = new Set();
		let snapshot = initial;
		let scheduled = false;
		const announce = () => {
			if (scheduled) return;
			scheduled = true;
			queueMicrotask(() => {
				scheduled = false;
				for (const listener of [...listeners]) try {
					listener();
				} catch (error) {}
			});
		};
		return {
			getSnapshot: () => snapshot,
			subscribe(listener) {
				listeners.add(listener);
				return () => {
					listeners.delete(listener);
				};
			},
			put(next) {
				if (same(snapshot, next)) return;
				snapshot = next;
				announce();
			},
			get watching() {
				return listeners.size;
			}
		};
	}
	function withoutKey(map, key) {
		if (!map.has(key)) return map;
		const next = new Map(map);
		next.delete(key);
		return next;
	}
	function sameList(left, right, same = Object.is) {
		if (left === right) return true;
		if (left.length !== right.length) return false;
		for (let at = 0; at < left.length; at += 1) {
			const one = left[at];
			const other = right[at];
			if (!same(one, other)) return false;
		}
		return true;
	}
	function upstreamBinding() {
		let off = null;
		return {
			detach(clear) {
				const held = off;
				off = null;
				clear?.();
				if (held === null) return;
				try {
					held();
				} catch {}
			},
			bind(attempt) {
				try {
					const held = attempt();
					off = typeof held === "function" ? held : null;
				} catch {}
			}
		};
	}
	//#endregion
	//#region src/host/settings-fields.ts
	const PLUGGABLE_PLUGIN_IDS = [
		"issue",
		"instruction",
		"spark",
		"review",
		"file-split",
		"test-audit"
	];
	const PLUGIN_VIEW_MAP = {
		issue: "issue",
		instruction: "notes",
		spark: "spark"
	};
	function disabledViewsOf(disabledPlugins) {
		const hidden = new Set();
		for (const id of disabledPlugins) {
			const view = PLUGIN_VIEW_MAP[id];
			if (view !== void 0) hidden.add(view);
		}
		return hidden;
	}
	const NODE_MODES = [
		"map",
		"milestones",
		"detail"
	];
	const OVERVIEW_MODES = ["full", "brief"];
	const MAP_LENS_BASES = ["recent", "all"];
	const CONFIG_WIDTH_MAX = 1200;
	const CORE_GUIDE_ID = "core";
	const PANEL_PREF_FIELDS = {
		lastTab: "lastTab",
		pinnedTabs: "pinnedTabs",
		nodeMode: "nodeMode",
		mapLens: "mapLens",
		overviewMode: "overviewMode",
		showArchived: "showArchived",
		showOtherStates: "showOtherStates",
		showClosedSparks: "showClosedSparks",
		injectInstructions: "injectInstructions",
		disabledPlugins: "disabledPlugins",
		guideSeen: "guideSeen",
		guideVersions: "guideVersions",
		configWidth: "configWidth",
		dispatchHost: "dispatchHost",
		inboundDoor: "inboundDoor",
		antigravityLaunchCommand: "antigravityLaunchCommand",
		antigravityApprovalHandling: "antigravityApprovalHandling",
		antigravityErrorRetryLimit: "antigravityErrorRetryLimit",
		antigravityErrorBackoffMs: "antigravityErrorBackoffMs",
		antigravityFallbackModels: "antigravityFallbackModels"
	};
	const VIEW_IDS = [
		"overview",
		"nodes",
		"issue",
		"notes",
		"spark",
		"config"
	];
	const ANCHOR_VIEW_IDS = [
		"overview",
		"nodes",
		"issue"
	];
	const CONFIG_VIEW_ID = "config";
	const TAB_VIEW_IDS = VIEW_IDS.filter((id) => id !== CONFIG_VIEW_ID);
	const AUX_VIEW_IDS = TAB_VIEW_IDS.filter((id) => !ANCHOR_VIEW_IDS.includes(id));
	const PANEL_PREF_DEFAULTS = {
		lastTab: "overview",
		pinnedTabs: ANCHOR_VIEW_IDS,
		nodeMode: "map",
		mapLens: "recent",
		overviewMode: "full",
		showArchived: false,
		showOtherStates: false,
		showClosedSparks: false,
		injectInstructions: true,
		disabledPlugins: [
			"review",
			"file-split",
			"test-audit"
		],
		guideSeen: false,
		guideVersions: {},
		configWidth: 920,
		dispatchHost: "dsh",
		inboundDoor: false,
		antigravityLaunchCommand: "",
		antigravityApprovalHandling: "warn",
		antigravityErrorRetryLimit: 2,
		antigravityErrorBackoffMs: 2e3,
		antigravityFallbackModels: []
	};
	//#endregion
	//#region src/client/tabs.ts
	function isTabView(value) {
		return typeof value === "string" && TAB_VIEW_IDS.includes(value);
	}
	function pinnedOrder(value, disabled) {
		const kept = [];
		for (const entry of Array.isArray(value) ? value : []) {
			if (!isTabView(entry) || kept.includes(entry) || disabled?.has(entry) === true) continue;
			kept.push(entry);
		}
		for (const anchor of ANCHOR_VIEW_IDS) if (!kept.includes(anchor) && disabled?.has(anchor) !== true) kept.push(anchor);
		return kept;
	}
	function unpinnedViews(order, disabled) {
		return TAB_VIEW_IDS.filter((id) => !order.includes(id) && disabled?.has(id) !== true);
	}
	function pinView(order, id) {
		if (!isTabView(id) || order.includes(id)) return order;
		return [...order, id];
	}
	function unpinView(order, id) {
		if (!isTabView(id) || ANCHOR_VIEW_IDS.includes(id) || !order.includes(id)) return order;
		return order.filter((held) => held !== id);
	}
	function moveView(order, from, target, side) {
		if (from === target || !order.includes(from) || !order.includes(target)) return order;
		const rest = order.filter((held) => held !== from);
		const at = rest.indexOf(target);
		const next = [...rest];
		next.splice(side === "before" ? at : at + 1, 0, from);
		return next;
	}
	//#endregion
	//#region src/client/prefs.ts
	function clampConfigWidth(px) {
		return Math.round(Math.min(CONFIG_WIDTH_MAX, Math.max(480, px)));
	}
	const VIEW_WORDS = {
		overview: "view.overview",
		nodes: "view.nodes",
		notes: "view.notes",
		issue: "view.issue",
		spark: "view.spark",
		config: "view.config"
	};
	const LEGACY_TABS = {
		map: {
			tab: "nodes",
			mode: "map",
			page: false
		},
		detail: {
			tab: "nodes",
			mode: "detail",
			page: false
		},
		milestones: {
			tab: "nodes",
			mode: "milestones",
			page: true
		}
	};
	const DEFAULT_PREFS = {
		tab: PANEL_PREF_DEFAULTS.lastTab,
		pinned: PANEL_PREF_DEFAULTS.pinnedTabs,
		nodeMode: PANEL_PREF_DEFAULTS.nodeMode,
		mapLens: PANEL_PREF_DEFAULTS.mapLens,
		overviewMode: PANEL_PREF_DEFAULTS.overviewMode,
		archived: PANEL_PREF_DEFAULTS.showArchived,
		otherStates: PANEL_PREF_DEFAULTS.showOtherStates,
		closedSparks: PANEL_PREF_DEFAULTS.showClosedSparks,
		injectInstructions: PANEL_PREF_DEFAULTS.injectInstructions,
		disabledPlugins: PANEL_PREF_DEFAULTS.disabledPlugins,
		guideSeen: PANEL_PREF_DEFAULTS.guideSeen,
		guideVersions: PANEL_PREF_DEFAULTS.guideVersions,
		configWidth: PANEL_PREF_DEFAULTS.configWidth
	};
	function parseGuideVersions(raw) {
		if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return DEFAULT_PREFS.guideVersions;
		const out = {};
		for (const [key, value] of Object.entries(raw)) if (typeof value === "number" && Number.isInteger(value) && value >= 0) out[key] = value;
		return out;
	}
	function guideVersionOf(prefs, id) {
		const recorded = prefs.guideVersions[id];
		if (typeof recorded === "number" && Number.isInteger(recorded) && recorded >= 0) return recorded;
		if (id === "core" && prefs.guideSeen) return 1;
		return 0;
	}
	function prefsFromSection(section) {
		const held = typeof section === "object" && section !== null ? section : {};
		const rawTab = held[PANEL_PREF_FIELDS.lastTab];
		const legacy = typeof rawTab === "string" ? LEGACY_TABS[rawTab] : void 0;
		const mode = held[PANEL_PREF_FIELDS.nodeMode];
		const draw = held[PANEL_PREF_FIELDS.overviewMode];
		const lens = held[PANEL_PREF_FIELDS.mapLens];
		const inject = held[PANEL_PREF_FIELDS.injectInstructions];
		const rawDisabled = held[PANEL_PREF_FIELDS.disabledPlugins];
		const recordedDisabled = Array.isArray(rawDisabled) ? rawDisabled.filter((entry) => typeof entry === "string") : DEFAULT_PREFS.disabledPlugins;
		const disabledSet = new Set(recordedDisabled);
		const disabledPlugins = PLUGGABLE_PLUGIN_IDS.filter((id) => disabledSet.has(id));
		const drawn = NODE_MODES.includes(mode) ? mode : null;
		return {
			tab: VIEW_IDS.includes(rawTab) ? rawTab : legacy?.tab ?? DEFAULT_PREFS.tab,
			pinned: pinnedOrder(held[PANEL_PREF_FIELDS.pinnedTabs]),
			nodeMode: legacy?.page === true ? legacy.mode : drawn ?? legacy?.mode ?? DEFAULT_PREFS.nodeMode,
			mapLens: MAP_LENS_BASES.includes(lens) ? lens : DEFAULT_PREFS.mapLens,
			overviewMode: OVERVIEW_MODES.includes(draw) ? draw : DEFAULT_PREFS.overviewMode,
			archived: held[PANEL_PREF_FIELDS.showArchived] === true,
			otherStates: held[PANEL_PREF_FIELDS.showOtherStates] === true,
			closedSparks: held[PANEL_PREF_FIELDS.showClosedSparks] === true,
			injectInstructions: typeof inject === "boolean" ? inject : DEFAULT_PREFS.injectInstructions,
			disabledPlugins,
			guideSeen: held[PANEL_PREF_FIELDS.guideSeen] === true,
			guideVersions: parseGuideVersions(held[PANEL_PREF_FIELDS.guideVersions]),
			configWidth: typeof held[PANEL_PREF_FIELDS.configWidth] === "number" && Number.isFinite(held[PANEL_PREF_FIELDS.configWidth]) ? clampConfigWidth(held[PANEL_PREF_FIELDS.configWidth]) : DEFAULT_PREFS.configWidth
		};
	}
	function prefsWriteOp(field, value) {
		return {
			op: "set",
			path: [field],
			value
		};
	}
	const UNAVAILABLE = Object.freeze({
		prefs: DEFAULT_PREFS,
		status: "unavailable",
		settled: false,
		revision: void 0,
		writable: false,
		refused: false
	});
	function sameSnapshot(left, right) {
		return left.status === right.status && left.settled === right.settled && left.revision === right.revision && left.writable === right.writable && left.refused === right.refused && samePrefs(left.prefs, right.prefs);
	}
	function sameRecord(left, right) {
		const keys = Object.keys(left);
		if (keys.length !== Object.keys(right).length) return false;
		for (const key of keys) if (left[key] !== right[key]) return false;
		return true;
	}
	function samePrefs(left, right) {
		for (const key of Object.keys(DEFAULT_PREFS)) {
			const before = left[key];
			const after = right[key];
			if (Array.isArray(before) && Array.isArray(after)) {
				if (!sameList(before, after)) return false;
				continue;
			}
			if (typeof before === "object" && before !== null && typeof after === "object" && after !== null) {
				if (!sameRecord(before, after)) return false;
				continue;
			}
			if (before !== after) return false;
		}
		return true;
	}
	function createPrefsSource() {
		const store = createStore(UNAVAILABLE, sameSnapshot);
		const binding = upstreamBinding();
		let form = null;
		let settled = false;
		const setRefused = (refused) => {
			if (store.getSnapshot().refused === refused) return;
			store.put({
				...store.getSnapshot(),
				refused
			});
		};
		const derive = () => {
			let next = UNAVAILABLE;
			if (form !== null) try {
				const held = form.getSnapshot();
				next = {
					prefs: prefsFromSection(held.value),
					status: held.status === "ready" ? "ready" : held.status === "loading" ? "loading" : "unavailable",
					settled: true,
					revision: typeof held.revision === "number" ? held.revision : void 0,
					writable: held.writable === true,
					refused: store.getSnapshot().refused
				};
			} catch (error) {
				next = {
					...UNAVAILABLE,
					settled: true
				};
			}
			else if (settled) next = {
				...UNAVAILABLE,
				settled: true
			};
			store.put(next);
		};
		const detach = () => {
			binding.detach(() => {
				form = null;
			});
		};
		return {
			getSnapshot: store.getSnapshot,
			subscribe: store.subscribe,
			settle() {
				if (settled) return;
				settled = true;
				derive();
			},
			attach(next) {
				detach();
				if (next === null) {
					derive();
					return () => void 0;
				}
				form = next;
				binding.bind(() => next.subscribe(derive));
				derive();
				return () => {
					if (form === next) detach();
				};
			},
			write(field, value) {
				const held = form;
				if (held === null) return Promise.resolve(false);
				const ops = [prefsWriteOp(field, value)];
				const settle = (accepted) => {
					setRefused(!accepted);
					return accepted;
				};
				const again = () => {
					try {
						return Promise.resolve(held.mutate(ops)).then((accepted) => settle(accepted === true), () => settle(false));
					} catch (error) {
						return Promise.resolve(settle(false));
					}
				};
				try {
					return Promise.resolve(held.mutate(ops, store.getSnapshot().revision)).then((accepted) => accepted === true ? settle(true) : again(), () => again());
				} catch (error) {
					return again();
				}
			}
		};
	}
	const DEFAULT_SOURCE = createPrefsSource();
	//#endregion
	//#region src/client/locales/en.ts
	const en = {
		"brand.mark": "SUPERWORKER",
		"seat.label": "Superworker",
		"settings.section": "Superworker",
		"panel.not-enabled": "This workspace’s record has no nodes yet.",
		"panel.no-record": "This workspace has no Superworker record.",
		"panel.no-record.start": "Quick start with /sw-route",
		"panel.ungrouped-empty": "The ungrouped bucket holds no record; this session belongs to a workspace in the list.",
		"panel.unreadable": "This workspace’s record cannot be read.",
		"panel.no-session": "No session is selected, so the workspace cannot be determined.",
		"panel.crashed": "An error occurred while displaying this page.",
		"panel.legacy.title": "The record directory was renamed",
		"panel.legacy.body": "This project still uses the previous record directory. The plugin reads `.superworker` only, so there is nothing to show here.",
		"panel.legacy.link": "Let an agent finish the migration",
		"workspace.aria": "Workspace",
		"workspace.ungrouped": "Ungrouped",
		"state.done": "Delivered",
		"state.running": "Running",
		"state.todo": "Not started",
		"state.shelved": "Waiting",
		"state.ready": "Ready",
		"state.next": "Entering next",
		"gate.manual": "Manual step",
		"gate.checkpoint": "Checkpoint",
		"source.review": "review",
		"source.sw-split": "split",
		"source.sw-issue-repair": "issue",
		"source.sw-test-audit": "audit",
		"source.unknown": "auto",
		"issue.open": "Open",
		"issue.acknowledged": "Acknowledged",
		"issue.rejected": "Rejected",
		"issue.resolved": "Resolved",
		"spark.state.open": "Unpromoted",
		"spark.state.promoted": "Promoted",
		"spark.state.dropped": "Dropped",
		"spark.empty": "This record holds no sparks yet.",
		"spark.list.aria": "Spark pool",
		"spark.launch.pin": "Park an idea",
		"spark.title.placeholder": "Park an idea",
		"spark.title.aria": "Park an idea",
		"spark.note.placeholder": "Note (optional)",
		"spark.note.aria": "Note",
		"spark.add": "Add",
		"spark.detail-level.aria": "Spark pool detail",
		"spark.lean.tip": "{state} × {count}",
		"spark.drop": "Drop",
		"spark.drop.tip": "Drop: this spark stops waiting to become work; it is marked dropped",
		"spark.to.tip": "Open the board focused on {target}",
		"view.overview": "Now",
		"view.nodes": "Board",
		"view.notes": "Instructions",
		"view.issue": "Issues",
		"view.spark": "Sparks",
		"view.config": "Settings",
		"tabs.row.aria": "Views",
		"tabs.more": "More",
		"tabs.more.aria": "More views",
		"tabs.pin": "Pin to the tab row",
		"tabs.pin.aria": "Pin {view} to the tab row",
		"tabs.unpin": "Fold into More",
		"tabs.unpin.aria": "Fold {view} into More",
		"settings.unavailable": "DSH does not expose {ns} as a settings namespace yet, so changes here are not saved.",
		"settings.answer.label": "Terminology level",
		"settings.answer.desc": "How technical terms are explained in reports (overridable per project).",
		"settings.answer.no-session": "Not connected to the Superworker service; global settings are unavailable.",
		"settings.preset.label": "Default working mode",
		"settings.preset.desc": "New workspaces snapshot these global settings; switching presets affects future workspaces only.",
		"settings.preset.custom": "Custom",
		"settings.preset.option.code.desc": "Enables the code engineering kit, per-node review, and worktree isolation",
		"settings.preset.option.general.desc": "Streamlined for research, writing, and everyday tasks with engineering checks off",
		"settings.preset.option.custom.desc": "Keep your current custom global settings",
		"settings.preset.confirm.text": "Switch global defaults to “{preset}”? This overwrites your custom global values (existing projects are unaffected).",
		"settings.preset.confirm.apply": "Overwrite",
		"settings.core.name": "Core defaults",
		"settings.core.desc": "Shared conversation and concurrency defaults across all workspaces",
		"settings.core.badge": "Always on",
		"settings.core.worktree.auto": "Auto by repo (fork with .git, else off)",
		"settings.defaults.review-rounds.desc": "Machine default for per-node review rounds: no review, a fixed number of rounds, or unlimited until resolved (overridable per project or line).",
		"settings.defaults.review-limit.desc": "When a capped review still has unresolved items (overridable per project or line).",
		"settings.advanced.group.general": "General",
		"settings.advanced.group.code": "Code engineering",
		"settings.cap.label": "Provides",
		"settings.cap.tab": "Panel tab",
		"settings.cap.skills": "Skills",
		"settings.cap.disabled": "This module is currently off. Enable it to expose these capabilities and apply the settings below.",
		"settings.cap.gated": "Enable “Code engineering kit” above for this module to take effect.",
		"settings.advanced.footer": "Changes apply immediately; local records are kept when disabled.",
		"settings.advanced.reset": "Factory reset",
		"settings.reset.confirm.text": "Reset all global settings and plugin switches back to factory defaults (Knowledge Work)?",
		"settings.reset.confirm.apply": "Confirm reset",
		"settings.plugin.review.act.name": "Auto-insert by default",
		"settings.plugin.review.act.desc": "Insert an acceptance node when a line drains (overridable per project or line).",
		"settings.plugin.file-split.act.name": "Auto-split by default",
		"settings.plugin.file-split.act.desc": "Insert a split node when changed files cross the threshold (overridable per project or line).",
		"settings.plugin.test-audit.act.name": "Audit test duration by default",
		"settings.plugin.test-audit.act.desc": "Insert an optimization node when full tests exceed the limit (overridable per project or line).",
		"settings.plugin.code.name": "Code engineering kit",
		"settings.plugin.code.desc": "Run workspaces as code projects by default; when off, inspections that require it stay inactive.",
		"settings.plugin.needs-kit": "requires code kit",
		"settings.plugin.issue.name": "Issue pool",
		"settings.plugin.issue.desc": "Collect open issues and keep their weights and states on the issues tab.",
		"settings.plugin.issue.act.name": "Auto-insert repair node",
		"settings.plugin.issue.act.desc": "Insert a repair node at node close when the issue pool weight exceeds the limit (overridable per project or line).",
		"settings.plugin.instruction.name": "Instructions",
		"settings.plugin.instruction.desc": "Maintain standing rules injected into each session turn.",
		"settings.plugin.spark.name": "Spark pool",
		"settings.plugin.spark.desc": "Park ideas outside the graph until promoted into pipeline work.",
		"settings.plugin.review.name": "Auto acceptance",
		"settings.plugin.review.desc": "Insert a review node when a line drains before archiving.",
		"settings.plugin.file-split.name": "File split",
		"settings.plugin.file-split.desc": "Insert a split node when changed source files exceed the line threshold.",
		"settings.plugin.test-audit.name": "Test duration audit",
		"settings.plugin.test-audit.desc": "Insert an optimization node when full test suite duration crosses the limit.",
		"settings.plugin.experimental": "experimental",
		"settings.plugin.updated": "updated",
		"settings.token.label": "Estimated token use",
		"settings.token.level.1": "Low",
		"settings.token.level.2": "Low–Med",
		"settings.token.level.3": "Medium",
		"settings.token.level.4": "Med–High",
		"settings.token.level.5": "High",
		"common.settings": "Settings",
		"common.close": "Close",
		"common.cancel": "Cancel",
		"common.delete": "Delete",
		"common.archive": "Archive",
		"common.revive": "Revive",
		"common.collapse": "Collapse",
		"common.unset": "Not set",
		"common.global": "Global",
		"common.step-up": "Step up",
		"common.step-down": "Step down",
		"common.expand-more": "Show {count} more",
		"common.preset.code": "Software Engineering",
		"common.preset.general": "Knowledge Work",
		"board.mode.aria": "How this page draws",
		"board.mode.map": "Map",
		"board.mode.milestones": "Achievements",
		"board.mode.detail": "List",
		"board.row.go": "Go to this session",
		"board.unassigned.aria": "Unassigned cells",
		"board.unassigned.word": " unassigned",
		"board.unassigned.hand": "Classify with agent",
		"map.region.aria": "The whole drawing",
		"map.overview.aria": "Overview / back to the focus",
		"map.refresh.aria": "Read the record again",
		"map.card.aria": "Session for {node}",
		"map.card.go": "press again to go to this session",
		"map.lens.pill.aria": "Map lens",
		"map.lens.pop.aria": "Lens and lines",
		"map.lens.modes.aria": "Base lens",
		"map.lens.recent": "Recent",
		"map.lens.all": "All",
		"map.lens.clear.title": "Back to the base lens",
		"milestones.empty": "This record holds no archived milestone yet.",
		"milestones.list.aria": "Archived milestones",
		"milestones.nodes.one": " node",
		"milestones.nodes.other": " nodes",
		"milestones.topology": "View topology",
		"milestones.plate.achievements.one": " achievement",
		"milestones.plate.achievements.other": " achievements",
		"milestones.plate.seconds": " run in total",
		"milestones.plate.seconds.measured": " measured over {nodes} nodes",
		"detail.folded.cells.one": " cell",
		"detail.folded.cells.other": " cells",
		"detail.map": "View map",
		"node.open": "Open session",
		"cell.stranded": "This cell still has its dispatch claim on disk, but its session is gone: ask for `cycle retry {cycle} {node} --drop` to clear the claim, then `dispatch {cycle}` to open this round again.",
		"notes.detail-level.aria": "Instruction detail",
		"notes.count.tip": "{state} × {count}",
		"notes.launch.pin": "Record an instruction",
		"notes.scroll.aria": "User instructions",
		"notes.scope.aria": "What this sentence governs",
		"notes.text.placeholder": "Verbatim",
		"notes.text.aria": "Verbatim",
		"notes.add": "Add",
		"notes.empty": "This record holds no instructions yet.",
		"notes.empty-live": "No instruction is in force right now.",
		"notes.state.live": "In force",
		"notes.out-of-scope": "Out of scope",
		"notes.archived-mark": "Archived",
		"notes.said-at": "said",
		"notes.said-mark": "{mark} at",
		"notes.archive.tip": "Archive: this instruction stops counting, and the entry stays where it is",
		"notes.revive.tip": "Make it count again",
		"notes.delete.tip": "Delete: this instruction and its text leave the record for good",
		"notes.delete.name": "Delete this instruction",
		"notes.delete.warning": "Deleting removes every trace of this instruction from the record.",
		"pool.detail-level.aria": "Issue pool detail",
		"pool.lean.tip": "{state} × {count}",
		"pool.lean": "Lean",
		"pool.full": "All",
		"pool.scroll.aria": "Issue pool",
		"pool.grip.aria": "Width of the pool and the case",
		"pool.case.aria": "Case",
		"pool.weight.tip": "{severity} · weight {weight} · {title}",
		"pool.gauge.aria": "Pool weight and the policy line",
		"pool.policy-line.tip": "policy line: issue_pool_weight_limit = {value}",
		"pool.severity.tip": "{severity} · weight {weight}",
		"pool.case.description": "Symptoms",
		"pool.case.suggestion": "Fix",
		"pool.case.locations": "Locations",
		"pool.case.plan": "Plan",
		"config.scope.aria": "Settings scope",
		"config.grip.aria": "Width of the settings column",
		"config.scope.project": "Project defaults",
		"config.scope.line": "One pipeline",
		"config.section.common": "Runtime",
		"config.section.modules": "Modules",
		"config.section.kit": "Code engineering kit",
		"config.section.kit.desc": "Verify and inspect with code rules; collapses engineering items when off",
		"config.section.node-review": "Review & acceptance",
		"config.section.node-review.desc": "Per-node internal review before delivery, and auto acceptance on drain",
		"config.section.general": "General",
		"config.section.general.desc": "Worktree isolation policy and reporting terminology style",
		"config.section.line.common": "Pipeline common",
		"config.section.line.modules": "Override project modules",
		"config.section.line.overridden": "{count} overridden",
		"config.action.reset": "Reset",
		"config.action.inherit": "Inherit from the project",
		"config.dep.hint": "requires {knob}",
		"config.preset.differs": "This project’s settings differ from the global starter preset ({preset}); project settings take precedence.",
		"config.preset.legacy": "Legacy project without an explicit code setting; default configuration remains active.",
		"config.preset.complete": "Fill with {preset}",
		"config.preset.custom": "Global custom",
		"config.unlimited": "Unlimited",
		"config.count.pass": "No review",
		"config.count.fixed": "Fixed rounds",
		"config.count.custom": "Custom cap",
		"config.option.answer.plain": "Plain",
		"config.option.answer.technical": "Technical",
		"config.option.on_review_limit.stop": "Stop & report",
		"config.option.on_review_limit.continue": "Log & continue",
		"config.option.test_tier.full": "Full suite",
		"config.option.test_tier.minimal": "Core checks",
		"config.option.worktree_mode.off": "Off",
		"config.option.worktree_mode.fork": "Isolated fork",
		"config.option.worktree_mode.reuse": "Reuse worktree",
		"config.option.when_shelved.stop": "Stop & wait",
		"config.option.when_shelved.continue": "Shelve & continue",
		"config.option.test_audit_delete.conservative": "Conservative",
		"config.option.test_audit_delete.strict": "Strict",
		"config.threshold.inherit": "Inherit the project",
		"config.line.pick.aria": "Choose the pipeline to set",
		"config.line.group.open": "In play",
		"config.line.group.archived": "Archived",
		"config.line.state.running": "running",
		"config.line.state.waiting": "waiting",
		"config.line.state.paused": "paused",
		"config.line.state.archived": "archived",
		"config.line.state.idle": "idle",
		"config.unregistered-caption": "No description available; value is validated by the engine",
		"config.row.code.name": "Enable code engineering",
		"config.row.code.caption": "Run this project with the code engineering kit; when off, dependent inspections do not trigger",
		"config.row.test_tier.name": "Test scope",
		"config.row.test_tier.caption": "Run the full test suite (full) or only key project checks (minimal)",
		"config.row.doc_sync.name": "Doc sync",
		"config.row.doc_sync.caption": "Sync documentation with code changes when a node wraps up",
		"config.row.answer.name": "Terminology level",
		"config.row.answer.caption": "Include plain explanations (plain) or use technical terms directly (technical)",
		"config.row.node_review_rounds.name": "Per-node review rounds",
		"config.row.node_review_rounds.caption": "How one node reviews inside itself: no review, a fixed number of rounds then the on-limit action, or unlimited until no criticals remain (the acceptance cap is a separate setting)",
		"config.row.on_review_limit.name": "When review caps out",
		"config.row.on_review_limit.caption": "When review hits the round cap with unresolved items: stop and report (stop), or record them and wrap up (continue)",
		"config.row.worktree_mode.name": "Worktree mode",
		"config.row.worktree_mode.caption": "Whether node tasks run in isolated Git worktrees",
		"config.row.max_agents.name": "Max concurrent subagents",
		"config.row.max_agents.caption": "Maximum number of subagents running concurrently in one session",
		"config.row.parallel.name": "Default pipeline concurrency",
		"config.row.parallel.caption": "Concurrency a pipeline inherits when it states none of its own",
		"config.row.when_shelved.name": "Default on undelivered node",
		"config.row.when_shelved.caption": "Policy a pipeline inherits when it states none: pause for review (stop) or shelve and continue (continue)",
		"config.row.issue_repair.name": "Auto-repair issues",
		"config.row.issue_repair.caption": "Insert a repair node when the issue pool exceeds its limit",
		"config.row.issue_pool.name": "Auto-insert issue repair node",
		"config.row.issue_pool.caption": "Insert a repair node at node close if the issue pool weight exceeds the limit",
		"config.row.issue_pool_weight_limit.name": "Issue pool weight limit",
		"config.row.issue_pool_weight_limit.caption": "Total severity weight threshold before triggering a repair node; clearing falls back to the factory value",
		"config.row.test_audit.name": "Auto-insert test audit node",
		"config.row.test_audit.caption": "Insert a test-audit node at node close if default single-round verification exceeds the limit",
		"config.row.test_seconds_limit.name": "Test runtime limit (seconds)",
		"config.row.test_seconds_limit.caption": "Maximum default single-round verification runtime before triggering a test audit; clearing falls back to the factory value",
		"config.row.test_audit_delete.name": "Gray-area deletion policy",
		"config.row.test_audit_delete.caption": "For brittle UI/snapshot or duplicate cases: conservative keeps and reports them; strict deletes them",
		"config.row.test_audit_split.name": "Allow fast/slow lane splitting",
		"config.row.test_audit_split.caption": "Whether test-audit may split or demote valid slow tests into a slow lane when deletion and speedup are not enough",
		"config.row.review_auto.name": "Auto acceptance",
		"config.row.review_auto.caption": "Insert an acceptance-review node when a pipeline drains, judging the delivered work against the routing intent",
		"config.row.max_review_rounds.name": "Auto acceptance round cap",
		"config.row.max_review_rounds.caption": "Maximum auto acceptance rounds; the last round judges only and inserts no nodes; pick the unlimited word for no ceiling (separate from per-node review rounds)",
		"config.row.file_split.name": "Auto-split large files",
		"config.row.file_split.caption": "Insert a split node at node close when a file the node changed crosses the line threshold",
		"config.row.split_line_threshold.name": "File line threshold",
		"config.row.split_line_threshold.caption": "A changed source file must reach this line count before a split evaluation is inserted",
		"config.row.model.name": "Pipeline model",
		"config.row.model.caption": "Model the sessions of this project pipelines open with; leave blank to follow DSH’s own default model",
		"config.line.row.when_shelved.name": "On undelivered node",
		"config.line.row.when_shelved.caption": "Pause the pipeline for review (stop) or shelve the node and continue (continue)",
		"config.line.row.parallel.name": "Pipeline concurrency",
		"config.line.row.parallel.caption": "Maximum number of nodes and sessions this pipeline runs concurrently; leave blank to inherit the project or global setting",
		"config.line.row.model.name": "Session model",
		"config.line.row.model.caption": "Model this pipeline sessions open with; leave blank to inherit the project setting",
		"config.model.inherit": "Inherit the project setting",
		"config.model.host-default": "Use DSH’s own default model",
		"config.line.row.code.caption": "Whether this pipeline carries the code engineering kit; overrides project setting",
		"config.line.row.test_tier.caption": "This pipeline’s verification scope; leave blank to inherit project setting",
		"config.line.row.doc_sync.caption": "Whether a node’s wrap-up syncs docs on this pipeline; leave blank to inherit project setting",
		"config.line.row.node_review_rounds.caption": "How one node reviews inside itself on this pipeline; inherit the project setting by default",
		"config.line.row.on_review_limit.caption": "What a capped review does on this pipeline; leave blank to inherit project setting",
		"config.line.row.issue_pool.caption": "Whether to check issue pool weight at node close on this pipeline; overrides project setting",
		"config.line.row.issue_pool_weight_limit.caption": "Pipeline-specific issue pool weight threshold; leave blank to inherit project setting",
		"config.line.row.test_audit.caption": "Whether to check test runtime at node close on this pipeline; overrides project setting",
		"config.line.row.test_seconds_limit.caption": "Pipeline-specific test runtime threshold (seconds); leave blank to inherit project setting",
		"config.line.row.test_audit_delete.caption": "Pipeline-specific gray-area deletion policy; leave blank to inherit project setting",
		"config.line.row.test_audit_split.caption": "Whether this pipeline allows fast/slow lane splitting; leave blank to inherit project setting",
		"config.line.row.review_auto.caption": "Whether to run auto acceptance when this pipeline drains; overrides project setting",
		"config.line.row.max_review_rounds.caption": "Pipeline-specific cap on auto acceptance rounds; inherit the project setting by default",
		"config.line.row.file_split.caption": "Whether to check for large files and insert split nodes at node close on this pipeline; overrides project setting",
		"config.line.row.split_line_threshold.caption": "Pipeline-specific file line threshold; leave blank to inherit project setting",
		"deps.owed.head": "",
		"deps.owed.tail": " prerequisites owed",
		"marks.running.elapsed": "Running · {elapsed}",
		"date.today": "Today",
		"date.yesterday": "Yesterday",
		"date.before-yesterday": "Two days ago",
		"date.month-day": "{month}/{day}",
		"span.hours-minutes": "{hours}h {minutes}m",
		"span.hours": "{hours}h",
		"span.minutes-seconds": "{minutes}m {seconds}s",
		"span.minutes": "{minutes}m",
		"span.seconds": "{seconds}s",
		"age.now": "just now",
		"age.minutes.one": "{count} minute ago",
		"age.minutes.other": "{count} minutes ago",
		"age.hours.one": "{count} hour ago",
		"age.hours.other": "{count} hours ago",
		"age.days.one": "{count} day ago",
		"age.days.other": "{count} days ago",
		"age.months.one": "{count} month ago",
		"age.months.other": "{count} months ago",
		"age.years.one": "{count} year ago",
		"age.years.other": "{count} years ago",
		"stamp.added": "added {when}",
		"stamp.started": "started {when}",
		"stamp.delivered": "delivered {when}",
		"stamp.shelved": "shelved {when}",
		"overview.empty.no-nodes": "This workspace has no nodes yet.",
		"overview.empty.no-session": "No node has run in this workspace yet.",
		"overview.empty.no-window": "No running session can be recognised right now.",
		"overview.empty.no-window-running": "{count} nodes are still running, but this DSH cannot find their conversations.",
		"overview.launch.pin": "Launch",
		"overview.launch.route": "Open a graph session",
		"overview.launch.conduct": "Open a line session",
		"overview.weight.light": "light",
		"overview.weight.standard": "standard",
		"overview.mode.auto": "auto",
		"overview.row.input": "input",
		"overview.row.think": "thinks",
		"overview.row.read": "reads",
		"overview.row.write": "writes",
		"overview.row.run": "runs",
		"overview.row.output": "says",
		"overview.row.dispatch": "dispatches",
		"overview.row.fail": "fails",
		"overview.row.tool": "calls",
		"overview.fault.before": "ended early",
		"overview.fault.user": "aborted by user",
		"overview.fault.disposed": "disposed",
		"overview.fault.interrupted": "interrupted",
		"overview.fault.error": "error",
		"overview.fault.other": "no word",
		"overview.window.aria": "Open this conversation",
		"overview.draw.aria": "How this step is drawn",
		"overview.draw.full": "Full",
		"overview.draw.brief": "Brief",
		"brief.done.thinking": "Analysis completed",
		"brief.done.read": "Read files",
		"brief.done.readImage": "Read images",
		"brief.done.search": "Searched code",
		"brief.done.write": "Wrote files",
		"brief.done.edit": "Edited files",
		"brief.done.commands": "Ran commands",
		"brief.done.code": "Ran code",
		"brief.done.webSearch": "Searched the web",
		"brief.done.webFetch": "Visited web pages",
		"brief.done.subagents": "Dispatched subagents",
		"brief.done.plan": "Updated the plan",
		"brief.done.questions": "Asked questions",
		"brief.done.tools": "Called tools",
		"brief.run.thinking": "Analyzing the request",
		"brief.run.read": "Reading files",
		"brief.run.readImage": "Reading images",
		"brief.run.search": "Searching code",
		"brief.run.write": "Writing files",
		"brief.run.edit": "Editing files",
		"brief.run.commands": "Running commands",
		"brief.run.code": "Running code",
		"brief.run.webSearch": "Searching the web",
		"brief.run.webFetch": "Visiting web pages",
		"brief.run.subagents": "Dispatching subagents",
		"brief.run.plan": "Updating the plan",
		"brief.run.questions": "Waiting for your action",
		"brief.run.tools": "Calling tools",
		"brief.step.joinTwo": "{first} and {second}",
		"brief.step.shared": "",
		"brief.step.comma": ", ",
		"brief.step.more": "{title}, etc.",
		"failure.arg-not-allowed": "This argument cannot address a record: {detail}",
		"failure.root-not-string": "The workspace root this call handed over is not a name: {detail}",
		"failure.tool-refused": "{detail}",
		"failure.scope-unknown": "Unrecognized scope: {detail}",
		"failure.empty-text": "Nothing to record: write the sentence first.",
		"failure.no-session-service": "This host exposes no {detail} service, so no session can be opened.",
		"failure.prompt-missing": "The dispatch prompt for this cell is not in the record ({detail}): dispatch first, then open a session.",
		"failure.open-failed": "The session did not open: {detail}",
		"failure.dispatch-refused": "The dispatch did not complete: {detail}",
		"failure.no-operation": "This channel has no {detail} operation.",
		"failure.not-connected": "This deployment is not connected to the Superworker record service, so records cannot be read.",
		"failure.no-write-channel": "This deployment has no usable write channel.",
		"failure.unparsable-answer": "The host returned data that cannot be parsed.",
		"failure.transport-failed": "{detail}",
		"failure.config-unreadable": "This workspace’s project settings cannot be read.",
		"failure.config-write-failed": "That write did not take effect.",
		"failure.settings-refused": "Not saved: the settings service did not accept this change.",
		"failure.settings-unwritable": "Display preferences were not saved: no settings service is connected, so this change lives only on this screen.",
		"failure.unstated": "The operation did not succeed and said nothing about why.",
		"guide.door": "Quick start",
		"tour.s1.title": "Welcome to Superworker! 🎉",
		"tour.s1.body1": "Hand your idea to Superworker — it settles the details with you first, splits tasks across child sessions in parallel, and pauses only at key decisions.",
		"tour.s1.body2": "Take a quick minute to see how the core flow works.",
		"tour.preset.title": "Pick your usual work mode! ✨",
		"tour.preset.body": "Superworker will set up matching defaults so you can jump right in.",
		"tour.preset.hint": "* You can adjust this anytime in Superworker settings",
		"tour.preset.group.aria": "Default work mode",
		"tour.preset.general.b1": "For research, writing, and everyday tasks",
		"tour.preset.general.b2": "Streamlined flow that runs straight through",
		"tour.preset.general.b3": "Code plugins and auto-repair checks off by default",
		"tour.preset.code.b1": "For software development and engineering projects",
		"tour.preset.code.b2": "Per-node review and worktree isolation on by default",
		"tour.preset.code.b3": "Code engineering kit and issue pool on by default",
		"tour.preset.custom.b1": "Keep your existing global configuration intact",
		"tour.preset.custom.b2": "Best if you already tailored your own setup",
		"tour.preset.custom.b3": "Fine-tune individual knobs in Superworker settings",
		"tour.s2.title": "Start from the + in the corner",
		"tour.s2.lead": "Open + to reach the two skills that matter:",
		"tour.s2.route": "turns your idea into a plan;",
		"tour.s2.conduct": "turns that plan into reality.",
		"tour.s3.title": "“Now”: your ringside seat",
		"tour.s3.body": "Watch progress from here at any time — which step is running, and what each session is thinking, all live. You stay out of it until something turns amber.",
		"tour.s4.title": "“Board”: the whole route",
		"tour.s4.body": "Every step the project has walked, at a glance: what is done, what is running, what is next. Switch to ",
		"tour.s4.name": "Achievements",
		"tour.s4.tail": " to look back at what has already shipped.",
		"tour.s5.title": "Ready? 🚀",
		"tour.s5.body1": "Ask the AI about anything else built in.",
		"tour.s5.body2": "Give it your idea now and get started!",
		"tour.s5.hint.lead": "* Click",
		"tour.s5.hint.tail": "up in the corner anytime to replay this tour",
		"tour.prev": "Previous step",
		"tour.next": "Next step",
		"tour.pager": "Step {index} of {total}",
		"tour.skip": "Skip",
		"tour.skip.last": "Later",
		"tour.start.lead": "Start with ",
		"tour.start.after": "",
		"tour.stage.welcome.node1.label": "Say what you want",
		"tour.stage.welcome.node1.sub": "One line is enough",
		"tour.stage.welcome.node2.label": "Plans & keeps moving",
		"tour.stage.welcome.node2.sub": "No chasing needed",
		"tour.stage.welcome.node3.label": "You make key calls",
		"tour.stage.welcome.node3.sub": "Calm and confident",
		"tour.stage.plus.hint": "Click here →",
		"tour.stage.plus.toast": "New session opened",
		"tour.stage.current.agent": "Main agent",
		"tour.stage.current.think": "Think",
		"tour.stage.current.thinkText": "Split the Dark mode node",
		"tour.stage.current.read": "Read",
		"tour.stage.current.write": "Write",
		"tour.stage.current.dispatch": "Dispatch",
		"tour.stage.current.dispatchText": "Two subagents in parallel",
		"tour.stage.current.subagent": "Subagent",
		"tour.stage.current.palette": "Palette",
		"tour.stage.current.running": "Running",
		"tour.stage.current.review": "Review",
		"tour.stage.current.waiting": "Waiting for you",
		"tour.stage.overview.map": "Map",
		"tour.stage.overview.achievements": "Achievements",
		"tour.stage.overview.details": "List",
		"tour.stage.overview.running": "Running",
		"tour.stage.overview.pending": "To confirm",
		"tour.stage.overview.done": "Done",
		"tour.stage.overview.node.scope": "Scope",
		"tour.stage.overview.node.design": "Design",
		"tour.stage.overview.node.toggle": "Toggle",
		"tour.stage.overview.node.review": "Review",
		"tour.stage.overview.node.release": "Release",
		"tour.stage.overview.ago.now": "Just now",
		"tour.stage.overview.ago.hour1": "1 hour ago",
		"tour.stage.overview.ago.hour2": "2 hours ago",
		"tour.stage.go.title": "New session",
		"tour.stage.go.question": "What are the Sparks and Instructions pages for?",
		"tour.stage.go.answer.command": "Instructions",
		"tour.stage.go.answer.commandText": " hold the standing rules you leave for it: write them once, and it remembers every turn; ",
		"tour.stage.go.answer.idea": "Sparks",
		"tour.stage.go.answer.ideaText": " is where you jot down ideas: pick one and it turns into a plan node in a click.",
		"tour.stage.go.placeholder": "Say what you have in mind…",
		"tour.stage.go.idea": "Add a dark mode to my blog"
	};
	//#endregion
	//#region src/client/locales/zh.ts
	const zh = {
		"brand.mark": "SUPERWORKER",
		"seat.label": "超级工坊",
		"settings.section": "工坊配置",
		"panel.not-enabled": "当前工作区的记录里还没有节点。",
		"panel.no-record": "当前工作区没有记录。",
		"panel.no-record.start": "用 /sw-route 快速开始",
		"panel.ungrouped-empty": "未分组名下没有记录；这条会话属于清单里的某个工作区。",
		"panel.unreadable": "无法读取当前工作区的记录。",
		"panel.no-session": "尚未选中会话，无法确定工作区。",
		"panel.crashed": "当前页面显示时出现错误。",
		"panel.legacy.title": "记录目录已更名",
		"panel.legacy.body": "当前项目仍在使用旧版记录目录。本插件只读取 `.superworker`，因此这里没有可显示的内容。",
		"panel.legacy.link": "由 agent 完成迁移",
		"workspace.aria": "工作区",
		"workspace.ungrouped": "未分组",
		"state.done": "已交付",
		"state.running": "进行中",
		"state.todo": "未开始",
		"state.shelved": "等待处理",
		"state.ready": "可开工",
		"state.next": "即将进线",
		"gate.manual": "手动节点",
		"gate.checkpoint": "检查点",
		"source.review": "验收",
		"source.sw-split": "拆分",
		"source.sw-issue-repair": "修问题",
		"source.sw-test-audit": "测审",
		"source.unknown": "自动",
		"issue.open": "未解决",
		"issue.acknowledged": "已承认",
		"issue.rejected": "已驳回",
		"issue.resolved": "已解决",
		"spark.state.open": "未转化",
		"spark.state.promoted": "已转化",
		"spark.state.dropped": "已放弃",
		"spark.empty": "这份记录里还没有灵感。",
		"spark.list.aria": "灵感池",
		"spark.launch.pin": "记一条灵感",
		"spark.title.placeholder": "记一条灵感",
		"spark.title.aria": "记一条灵感",
		"spark.note.placeholder": "备注，可不填",
		"spark.note.aria": "备注",
		"spark.add": "添加",
		"spark.detail-level.aria": "灵感池的详略",
		"spark.lean.tip": "{state} {count} 条",
		"spark.drop": "放弃",
		"spark.drop.tip": "放弃：这条灵感不再等着转化，标记为已放弃",
		"spark.to.tip": "转到概览，聚焦{target}",
		"view.overview": "当前",
		"view.nodes": "概览",
		"view.notes": "指令",
		"view.issue": "问题",
		"view.spark": "灵感",
		"view.config": "设置",
		"tabs.row.aria": "视图",
		"tabs.more": "更多",
		"tabs.more.aria": "更多视图",
		"tabs.pin": "固定到顶栏",
		"tabs.pin.aria": "固定{view}到顶栏",
		"tabs.unpin": "收进更多",
		"tabs.unpin.aria": "把{view}收进更多",
		"settings.unavailable": "DSH 还没把 {ns} 暴露成设置命名空间，这里的改动不会保存。",
		"settings.answer.label": "术语解释级别",
		"settings.answer.desc": "汇报时对专业术语的解释方式（可按项目覆盖）。",
		"settings.answer.no-session": "未连接到超级工坊服务，暂无法读取或修改全局配置。",
		"settings.preset.label": "默认工作模式",
		"settings.preset.desc": "新建工作区将快照当前全局配置；在此切换预设仅作用于未来新建项目，不影响已有工作区。",
		"settings.preset.custom": "自定义",
		"settings.preset.option.code.desc": "启用代码工程套件、节点复审与工作树隔离",
		"settings.preset.option.general.desc": "面向调研、写作与日常办公，工程项关闭",
		"settings.preset.option.custom.desc": "保留你当前的全局自定义配置",
		"settings.preset.confirm.text": "将全局各项默认配置切换为「{preset}」？这会覆盖你当前在全局层的自定义设置（已有项目不受影响）。",
		"settings.preset.confirm.apply": "确认覆盖",
		"settings.core.name": "通用核心",
		"settings.core.desc": "所有工作区共享的基础对话与并发行为",
		"settings.core.badge": "始终启用",
		"settings.core.worktree.auto": "按仓库自动（有 .git 时 fork，否则 off）",
		"settings.defaults.review-rounds.desc": "单节点复审轮数的本机默认值：不复审、固定轮数，或不限制（可按项目或管线覆盖）。",
		"settings.defaults.review-limit.desc": "复审到顶仍有未解决项时的默认处理（可按项目或管线覆盖）。",
		"settings.advanced.group.general": "通用能力",
		"settings.advanced.group.code": "代码工程",
		"settings.cap.label": "包含能力",
		"settings.cap.tab": "面板页",
		"settings.cap.skills": "技能",
		"settings.cap.disabled": "当前模块已停用；开启后即可使用以上能力并生效下述配置。",
		"settings.cap.gated": "需要先开启「代码工程套件」，该模块才会生效。",
		"settings.advanced.footer": "更改立即生效；停用后仅隐藏入口与技能，保留已有记录。",
		"settings.advanced.reset": "全部恢复出厂",
		"settings.reset.confirm.text": "将所有全局设置与插件开关恢复为出厂默认（文档办公）？",
		"settings.reset.confirm.apply": "确认恢复出厂",
		"settings.plugin.review.act.name": "默认开启自动插入",
		"settings.plugin.review.act.desc": "管线排空时自动插入验收节点（可按项目或管线覆盖）。",
		"settings.plugin.file-split.act.name": "默认开启自动拆分",
		"settings.plugin.file-split.act.desc": "改动文件超过行数阈值时自动插入拆分节点（可按项目或管线覆盖）。",
		"settings.plugin.test-audit.act.name": "默认开启耗时检查",
		"settings.plugin.test-audit.act.desc": "全量测试耗时越线时自动插入优化节点（可按项目或管线覆盖）。",
		"settings.plugin.code.name": "代码工程套件",
		"settings.plugin.code.desc": "未单独设置时按代码工程运行；关闭后，依赖它的巡检插件不再触发。",
		"settings.plugin.needs-kit": "依赖代码工程套件",
		"settings.plugin.issue.name": "问题池",
		"settings.plugin.issue.desc": "收集待修问题，在问题页维护它们的权重与状态。",
		"settings.plugin.issue.act.name": "权重超限自动修复",
		"settings.plugin.issue.act.desc": "节点完成时若问题池总权重超限，自动插入修复节点（可按项目或管线覆盖）。",
		"settings.plugin.instruction.name": "指令清单",
		"settings.plugin.instruction.desc": "维护长期生效的规则清单，供每轮对话自动注入。",
		"settings.plugin.spark.name": "灵感池",
		"settings.plugin.spark.desc": "暂存图外想法，成熟后再手动转化为管线任务。",
		"settings.plugin.review.name": "自动验收",
		"settings.plugin.review.desc": "管线排空后自动插入验收节点，通过后再归档。",
		"settings.plugin.file-split.name": "大文件自动拆分",
		"settings.plugin.file-split.desc": "改动文件超过行数阈值时，自动插入拆分节点。",
		"settings.plugin.test-audit.name": "测试耗时度量",
		"settings.plugin.test-audit.desc": "全量测试耗时越线时，自动插入优化节点。",
		"settings.plugin.experimental": "实验性",
		"settings.plugin.updated": "近期更新",
		"settings.token.label": "预计 Token 消耗",
		"settings.token.level.1": "低",
		"settings.token.level.2": "中低",
		"settings.token.level.3": "中",
		"settings.token.level.4": "中高",
		"settings.token.level.5": "高",
		"common.settings": "设置",
		"common.close": "关闭",
		"common.cancel": "取消",
		"common.delete": "删除",
		"common.archive": "归档",
		"common.revive": "复原",
		"common.collapse": "收起",
		"common.unset": "未设置",
		"common.global": "全局",
		"common.step-up": "加一",
		"common.step-down": "减一",
		"common.expand-more": "展开其余 {count} 条",
		"common.preset.code": "软件工程",
		"common.preset.general": "文档办公",
		"board.mode.aria": "这一页怎么画",
		"board.mode.map": "地图",
		"board.mode.milestones": "成就",
		"board.mode.detail": "明细",
		"board.row.go": "去这条会话",
		"board.unassigned.aria": "未归属节点",
		"board.unassigned.word": " 个节点未归属",
		"board.unassigned.hand": "由 Agent 归类",
		"map.region.aria": "整张图",
		"map.overview.aria": "全览 / 回到焦点",
		"map.refresh.aria": "重新读一遍",
		"map.card.aria": "{node} 的会话",
		"map.card.go": "再按一下去这条会话",
		"map.lens.pill.aria": "地图镜头",
		"map.lens.pop.aria": "镜头与管线",
		"map.lens.modes.aria": "基础镜头",
		"map.lens.recent": "近期",
		"map.lens.all": "全部",
		"map.lens.clear.title": "退回基础镜头",
		"milestones.empty": "这份记录里还没有已归档的里程碑。",
		"milestones.list.aria": "已归档里程碑",
		"milestones.nodes.one": " 个节点",
		"milestones.nodes.other": " 个节点",
		"milestones.topology": "查看拓扑",
		"milestones.plate.achievements.one": " 项成就",
		"milestones.plate.achievements.other": " 项成就",
		"milestones.plate.seconds": " 累计运行",
		"milestones.plate.seconds.measured": " 已测 {nodes} 个节点合计",
		"detail.folded.cells.one": " 格",
		"detail.folded.cells.other": " 格",
		"detail.map": "查看地图",
		"node.open": "开会话",
		"cell.stranded": "这一格的认领还在盘上，会话已经不在了：请 `cycle retry {cycle} {node} --drop` 清掉认领，再 `dispatch {cycle}` 重开这一棒。",
		"notes.detail-level.aria": "指令的详略",
		"notes.count.tip": "{state} {count} 条",
		"notes.launch.pin": "记一条指令",
		"notes.scroll.aria": "用户指令",
		"notes.scope.aria": "这句话管到哪儿",
		"notes.text.placeholder": "原话照抄",
		"notes.text.aria": "原话照抄",
		"notes.add": "添加",
		"notes.empty": "这份记录里还没有指令。",
		"notes.empty-live": "现在没有生效的指令。",
		"notes.state.live": "生效",
		"notes.out-of-scope": "范围外",
		"notes.archived-mark": "已归档",
		"notes.said-at": "说于",
		"notes.said-mark": "{mark}于",
		"notes.archive.tip": "收进归档：这一条不再生效，条目留在原处",
		"notes.revive.tip": "让它重新生效",
		"notes.delete.tip": "删掉：这一条连同正文一起从记录里拿走，放不回来",
		"notes.delete.name": "删除这一条",
		"notes.delete.warning": "此次删除将移除该指令的存在痕迹。",
		"pool.detail-level.aria": "问题池的详略",
		"pool.lean.tip": "{state} {count} 条",
		"pool.lean": "精简",
		"pool.full": "完整",
		"pool.scroll.aria": "问题池",
		"pool.grip.aria": "问题池与一案的宽度",
		"pool.case.aria": "一案",
		"pool.weight.tip": "{severity} · 权重 {weight} · {title}",
		"pool.gauge.aria": "问题池重量与策略线",
		"pool.policy-line.tip": "策略线：issue_pool_weight_limit = {value}",
		"pool.severity.tip": "{severity} · 权重 {weight}",
		"pool.case.description": "现象",
		"pool.case.suggestion": "修法",
		"pool.case.locations": "位置",
		"pool.case.plan": "方案",
		"config.scope.aria": "设置作用域",
		"config.grip.aria": "设置列的宽度",
		"config.scope.project": "项目默认",
		"config.scope.line": "单条管线",
		"config.section.common": "运行参数",
		"config.section.modules": "模块配置",
		"config.section.kit": "代码工程套件",
		"config.section.kit.desc": "按代码工程规则验证与巡检；关闭后，工程项自动收起",
		"config.section.node-review": "复审与验收",
		"config.section.node-review.desc": "单节点交付前的内部复审，以及整条管线排空后的自动验收",
		"config.section.general": "通用设置",
		"config.section.general.desc": "Worktree 隔离策略与汇报术语风格",
		"config.section.line.common": "管线常用",
		"config.section.line.modules": "覆写项目模块",
		"config.section.line.overridden": "已覆写 {count} 项",
		"config.action.reset": "重置",
		"config.action.inherit": "恢复继承",
		"config.dep.hint": "依赖 {knob}",
		"config.preset.differs": "当前项目配置与全局起手模板（{preset}）不一致，以项目配置为准。",
		"config.preset.legacy": "旧版项目未显式声明 code 设置，当前沿用默认配置。",
		"config.preset.complete": "按「{preset}」补齐",
		"config.preset.custom": "全局自定义",
		"config.unlimited": "不限制",
		"config.count.pass": "不复审",
		"config.count.fixed": "固定轮数",
		"config.count.custom": "自定义上限",
		"config.option.answer.plain": "通俗解释",
		"config.option.answer.technical": "专业术语",
		"config.option.on_review_limit.stop": "停手上报",
		"config.option.on_review_limit.continue": "记录后继续",
		"config.option.test_tier.full": "完整测试",
		"config.option.test_tier.minimal": "仅核心检查",
		"config.option.worktree_mode.off": "关闭",
		"config.option.worktree_mode.fork": "独立 Worktree",
		"config.option.worktree_mode.reuse": "复用 Worktree",
		"config.option.when_shelved.stop": "停手等待",
		"config.option.when_shelved.continue": "搁置并继续",
		"config.option.test_audit_delete.conservative": "保守",
		"config.option.test_audit_delete.strict": "激进",
		"config.threshold.inherit": "继承项目",
		"config.line.pick.aria": "选择要设置的管线",
		"config.line.group.open": "在办",
		"config.line.group.archived": "已归档",
		"config.line.state.running": "进行中",
		"config.line.state.waiting": "等待处理",
		"config.line.state.paused": "已暂停",
		"config.line.state.archived": "已归档",
		"config.line.state.idle": "空闲",
		"config.unregistered-caption": "暂无说明，输入值由引擎校验",
		"config.row.code.name": "启用代码工程",
		"config.row.code.caption": "按代码工程套件运行本项目；关闭后，依赖它的巡检插件不再触发",
		"config.row.test_tier.name": "测试范围",
		"config.row.test_tier.caption": "full 运行完整测试套件，minimal 仅运行核心检查项",
		"config.row.doc_sync.name": "文档同步",
		"config.row.doc_sync.caption": "节点收尾时是否让文档与代码改动保持同步",
		"config.row.answer.name": "术语解释级别",
		"config.row.answer.caption": "plain 附带通俗解释，technical 仅使用专业术语",
		"config.row.node_review_rounds.name": "单节点复审轮数",
		"config.row.node_review_rounds.caption": "单个节点内部独立复审的方式：不复审、固定轮数（到顶按复审到顶时处理），或不限制复审到无严重问题（自动验收的轮数是另一项设置）",
		"config.row.on_review_limit.name": "复审到顶时",
		"config.row.on_review_limit.caption": "有限轮复审结束仍有未解决项：stop 停手上报，continue 记录后继续收尾",
		"config.row.worktree_mode.name": "Worktree 隔离模式",
		"config.row.worktree_mode.caption": "控制节点任务是否在独立的 Git worktree 中执行",
		"config.row.max_agents.name": "并发 Subagent 上限",
		"config.row.max_agents.caption": "单个会话内允许同时运行的子代理最大数量",
		"config.row.parallel.name": "管线默认并发数",
		"config.row.parallel.caption": "管线未单独设置并发宽度时继承此值",
		"config.row.when_shelved.name": "节点未交付默认处理",
		"config.row.when_shelved.caption": "管线未单独设置时继承此值：停手等待（stop）或搁置后继续（continue）",
		"config.row.issue_repair.name": "问题池自动修复",
		"config.row.issue_repair.caption": "问题池超限时自动插入修复节点，关闭则不触发",
		"config.row.issue_pool.name": "问题池超限自动修复",
		"config.row.issue_pool.caption": "节点完成时若问题池总权重超限，自动插入修复节点",
		"config.row.issue_pool_weight_limit.name": "问题池权重上限",
		"config.row.issue_pool_weight_limit.caption": "触发修复节点的问题池总权重阈值，清空则回落到出厂值",
		"config.row.test_audit.name": "测试超时自动精简",
		"config.row.test_audit.caption": "节点完成时若默认单轮验证耗时超限，自动插入精简节点",
		"config.row.test_seconds_limit.name": "测试耗时上限（秒）",
		"config.row.test_seconds_limit.caption": "触发测试精简的默认单轮验证耗时阈值，清空则回落到出厂值",
		"config.row.test_audit_delete.name": "灰区测试删除策略",
		"config.row.test_audit_delete.caption": "对脆弱 UI/快照或重复业务用例：保守只记报告不删（conservative），激进直接删除（strict）",
		"config.row.test_audit_split.name": "允许建立快慢分档",
		"config.row.test_audit_split.caption": "删减与提速仍超限时，是否允许将重用例拆分或移入慢档；关闭则禁止分档",
		"config.row.review_auto.name": "自动验收",
		"config.row.review_auto.caption": "管线排空时自动插入验收节点，对照规划意图做自动验收后归档",
		"config.row.max_review_rounds.name": "自动验收轮数上限",
		"config.row.max_review_rounds.caption": "自动验收最多进行的轮数，最后一轮只判不再插入节点；选不限制则不设上限（单节点复审的轮数是另一项设置）",
		"config.row.file_split.name": "大文件自动拆分",
		"config.row.file_split.caption": "节点完成时若其改动过的源码文件超过行数阈值，自动插入拆分节点评估",
		"config.row.split_line_threshold.name": "文件行数阈值",
		"config.row.split_line_threshold.caption": "改动过的源码文件达到该行数才触发拆分评估",
		"config.row.model.name": "管线默认模型",
		"config.row.model.caption": "本项目各管线会话使用的模型，留空则沿用 DSH 自己的默认模型",
		"config.line.row.when_shelved.name": "节点未交付处理",
		"config.line.row.when_shelved.caption": "节点未交付时，管线暂停等待（stop）或搁置后继续（continue）",
		"config.line.row.parallel.name": "管线最大并发数",
		"config.line.row.parallel.caption": "该管线同时执行的最大节点与会话数量，留空则继承项目或全局配置",
		"config.line.row.model.name": "指定模型",
		"config.line.row.model.caption": "该管线会话使用的模型，留空则继承项目配置",
		"config.model.inherit": "继承项目配置",
		"config.model.host-default": "跟随 DSH 默认模型",
		"config.line.row.code.caption": "该管线是否携带代码工程套件，设置后覆盖项目配置",
		"config.line.row.test_tier.caption": "该管线的验证档位，留空则继承项目配置",
		"config.line.row.doc_sync.caption": "该管线节点收尾是否同步文档，留空则继承项目配置",
		"config.line.row.node_review_rounds.caption": "该管线内单个节点的复审方式，默认继承项目配置",
		"config.line.row.on_review_limit.caption": "该管线内复审到顶时的处理动作，留空则继承项目配置",
		"config.line.row.issue_pool.caption": "该管线节点完成时是否检查问题池权重，设置后覆盖项目配置",
		"config.line.row.issue_pool_weight_limit.caption": "该管线专属的问题池权重阈值，留空则继承项目配置",
		"config.line.row.test_audit.caption": "该管线节点完成时是否检查测试耗时，设置后覆盖项目配置",
		"config.line.row.test_seconds_limit.caption": "该管线专属的测试耗时阈值（秒），留空则继承项目配置",
		"config.line.row.test_audit_delete.caption": "该管线专属的灰区测试删除策略，留空则继承项目配置",
		"config.line.row.test_audit_split.caption": "该管线是否允许建立或移入快慢分档，留空则继承项目配置",
		"config.line.row.review_auto.caption": "该管线排空时是否自动验收，设置后覆盖项目配置",
		"config.line.row.max_review_rounds.caption": "该管线专属的自动验收轮数上限，默认继承项目配置",
		"config.line.row.file_split.caption": "该管线节点完成时是否检查大文件并插入拆分节点，设置后覆盖项目配置",
		"config.line.row.split_line_threshold.caption": "该管线专属的文件行数阈值，留空则继承项目配置",
		"deps.owed.head": "前置节点 ",
		"deps.owed.tail": " 个",
		"marks.running.elapsed": "进行中 · {elapsed}",
		"date.today": "今天",
		"date.yesterday": "昨天",
		"date.before-yesterday": "前天",
		"date.month-day": "{month}月{day}日",
		"span.hours-minutes": "{hours}小时{minutes}分",
		"span.hours": "{hours}小时",
		"span.minutes-seconds": "{minutes}分{seconds}秒",
		"span.minutes": "{minutes}分",
		"span.seconds": "{seconds}秒",
		"age.now": "刚刚",
		"age.minutes.one": "{count}分钟前",
		"age.minutes.other": "{count}分钟前",
		"age.hours.one": "{count}小时前",
		"age.hours.other": "{count}小时前",
		"age.days.one": "{count}天前",
		"age.days.other": "{count}天前",
		"age.months.one": "{count}个月前",
		"age.months.other": "{count}个月前",
		"age.years.one": "{count}年前",
		"age.years.other": "{count}年前",
		"stamp.added": "{when}加入",
		"stamp.started": "{when}开始",
		"stamp.delivered": "{when}交付",
		"stamp.shelved": "{when}挂起",
		"overview.empty.no-nodes": "这个工作区还没有节点。",
		"overview.empty.no-session": "这个工作区没有已执行的节点。",
		"overview.empty.no-window": "当前没有可识别的运行中会话。",
		"overview.empty.no-window-running": "还有 {count} 个节点在运行，但在这个 DSH 里找不到它们的会话。",
		"overview.launch.pin": "启动",
		"overview.launch.route": "开一个改图会话",
		"overview.launch.conduct": "开一个推线会话",
		"overview.weight.light": "轻",
		"overview.weight.standard": "标准",
		"overview.mode.auto": "自动",
		"overview.row.input": "输入",
		"overview.row.think": "思考",
		"overview.row.read": "读取",
		"overview.row.write": "写入",
		"overview.row.run": "运行",
		"overview.row.output": "输出",
		"overview.row.dispatch": "派出",
		"overview.row.fail": "失败",
		"overview.row.tool": "调用",
		"overview.fault.before": "提前结束",
		"overview.fault.user": "被手动停下",
		"overview.fault.disposed": "宿主中断",
		"overview.fault.interrupted": "进程中断",
		"overview.fault.error": "出错",
		"overview.fault.other": "没有交代",
		"overview.window.aria": "打开这个会话",
		"overview.draw.aria": "这一步怎么画",
		"overview.draw.full": "完整",
		"overview.draw.brief": "简洁",
		"brief.done.thinking": "已完成分析",
		"brief.done.read": "已读取文件",
		"brief.done.readImage": "已读取图片",
		"brief.done.search": "已搜索代码",
		"brief.done.write": "已写入文件",
		"brief.done.edit": "修改了文件",
		"brief.done.commands": "执行了命令",
		"brief.done.code": "运行了代码",
		"brief.done.webSearch": "已搜索网页",
		"brief.done.webFetch": "已访问网页",
		"brief.done.subagents": "已派出",
		"brief.done.plan": "更新了计划",
		"brief.done.questions": "向用户提出了问题",
		"brief.done.tools": "已调用工具",
		"brief.run.thinking": "正在分析请求",
		"brief.run.read": "正在读取文件",
		"brief.run.readImage": "正在读取图片",
		"brief.run.search": "正在搜索代码",
		"brief.run.write": "正在写入文件",
		"brief.run.edit": "正在编辑文件",
		"brief.run.commands": "正在运行命令",
		"brief.run.code": "正在运行代码",
		"brief.run.webSearch": "正在搜索网页",
		"brief.run.webFetch": "正在访问网页",
		"brief.run.subagents": "正在派出",
		"brief.run.plan": "正在更新计划",
		"brief.run.questions": "等待你的操作",
		"brief.run.tools": "正在调用工具",
		"brief.step.joinTwo": "{first}并{second}",
		"brief.step.shared": "已",
		"brief.step.comma": "，",
		"brief.step.more": "{title}等",
		"failure.arg-not-allowed": "该参数不能进入记录：{detail}",
		"failure.root-not-string": "这次调用交给它的工作区根不是一个名字：{detail}",
		"failure.tool-refused": "{detail}",
		"failure.scope-unknown": "无法识别的范围：{detail}",
		"failure.empty-text": "空话不落笔：先写一句原话。",
		"failure.no-session-service": "这个宿主没有 {detail} 服务，开不了会话。",
		"failure.prompt-missing": "这一格的派发提示不在记录里（{detail}）：先派发，再开会话。",
		"failure.open-failed": "会话没有开成：{detail}",
		"failure.dispatch-refused": "派发没有完成：{detail}",
		"failure.no-operation": "这条通道上没有 {detail} 这个操作。",
		"failure.not-connected": "该部署未连接记录服务，无法读取记录。",
		"failure.no-write-channel": "该部署没有可用的写入通道。",
		"failure.unparsable-answer": "宿主返回了无法解析的数据。",
		"failure.transport-failed": "{detail}",
		"failure.config-unreadable": "无法读取该工作区的项目设置。",
		"failure.config-write-failed": "这次写入没有生效。",
		"failure.settings-refused": "保存失败：设置服务没有接受这次改动。",
		"failure.settings-unwritable": "显示偏好未能保存：设置服务未连接，本次改动只在当前页面生效。",
		"failure.unstated": "这次操作没有成功，也没有说出原因。",
		"guide.door": "快速开始",
		"tour.s1.title": "欢迎来到超级工坊！🎉",
		"tour.s1.body1": "把想法交给超级工坊，它会先与你敲定细节，再将任务拆解到子会话中并行推进，只在关键节点请你拍板。",
		"tour.s1.body2": "接下来一分钟，带你快速上手核心流程。",
		"tour.preset.title": "先挑一个你常用的工作模式吧！✨",
		"tour.preset.body": "选好后超级工坊会按你的习惯配好默认流程，上手更顺手。",
		"tour.preset.hint": "* 后续可随时在「工坊配置」中调整",
		"tour.preset.group.aria": "默认工作模式",
		"tour.preset.general.b1": "适用于调研、写作与日常任务",
		"tour.preset.general.b2": "流程精简，直通执行不打扰",
		"tour.preset.general.b3": "工程插件与自检修复默认关闭",
		"tour.preset.code.b1": "适用于代码开发与工程项目",
		"tour.preset.code.b2": "开启节点复审与工作树隔离",
		"tour.preset.code.b3": "默认启用代码套件与问题池",
		"tour.preset.custom.b1": "保留现有全局配置不被覆盖",
		"tour.preset.custom.b2": "适合已有自定义工作流的用户",
		"tour.preset.custom.b3": "可在「工坊配置」按需微调",
		"tour.s2.title": "从右下角的 + 开始",
		"tour.s2.lead": "点开 +，调用最关键的两个技能：",
		"tour.s2.route": "将你的想法变为计划；",
		"tour.s2.conduct": "将你的计划变为现实。",
		"tour.s3.title": "「当前」：你的观察席",
		"tour.s3.body": "在这里随时掌控你的进度！无论你想知道的是现在执行到了哪一步，还是每个会话在想什么，这里都实时可见。直到橙色亮起为止，你都无需介入。",
		"tour.s4.title": "「概览」：整张路线图",
		"tour.s4.body": "项目走过的路尽收眼底！哪一步已完成，哪一步正在跑，哪一步马上到，一览无余。切到",
		"tour.s4.name": "「成就」",
		"tour.s4.tail": "，还能回顾已经交付的成果。",
		"tour.s5.title": "准备好了吗？🚀",
		"tour.s5.body1": "更多有趣的内置功能，询问 AI 即可了解。",
		"tour.s5.body2": "现在就把你的想法告诉 AI，开启工坊吧！",
		"tour.s5.hint.lead": "* 随时点右上角",
		"tour.s5.hint.tail": "重温本教程",
		"tour.prev": "上一步",
		"tour.next": "下一步",
		"tour.pager": "第 {index} 步，共 {total} 步",
		"tour.skip": "跳过",
		"tour.skip.last": "稍后再说",
		"tour.start.lead": "用 ",
		"tour.start.after": " 开始",
		"tour.stage.welcome.node1.label": "说出想法",
		"tour.stage.welcome.node1.sub": "一句话就够",
		"tour.stage.welcome.node2.label": "拆成计划，自己往下推",
		"tour.stage.welcome.node2.sub": "不用你催",
		"tour.stage.welcome.node3.label": "关键处，你来拍板",
		"tour.stage.welcome.node3.sub": "省心又放心",
		"tour.stage.plus.hint": "点这里 →",
		"tour.stage.plus.toast": "新会话已打开",
		"tour.stage.current.agent": "主助手",
		"tour.stage.current.think": "思考",
		"tour.stage.current.thinkText": "拆解「暗色模式」节点",
		"tour.stage.current.read": "读取",
		"tour.stage.current.write": "写入",
		"tour.stage.current.dispatch": "派出",
		"tour.stage.current.dispatchText": "两位子助手分头干活",
		"tour.stage.current.subagent": "子助手",
		"tour.stage.current.palette": "调整配色",
		"tour.stage.current.running": "运行中",
		"tour.stage.current.review": "验收",
		"tour.stage.current.waiting": "等你确认",
		"tour.stage.overview.map": "地图",
		"tour.stage.overview.achievements": "成就",
		"tour.stage.overview.details": "明细",
		"tour.stage.overview.running": "运行",
		"tour.stage.overview.pending": "待确认",
		"tour.stage.overview.done": "已完成",
		"tour.stage.overview.node.scope": "需求梳理",
		"tour.stage.overview.node.design": "方案设计",
		"tour.stage.overview.node.toggle": "切换开关",
		"tour.stage.overview.node.review": "验收确认",
		"tour.stage.overview.node.release": "上线发布",
		"tour.stage.overview.ago.now": "刚刚",
		"tour.stage.overview.ago.hour1": "1 小时前",
		"tour.stage.overview.ago.hour2": "2 小时前",
		"tour.stage.go.title": "新会话",
		"tour.stage.go.question": "「灵感」和「指令」页是干嘛用的？",
		"tour.stage.go.answer.command": "「指令」",
		"tour.stage.go.answer.commandText": "是你给它留的长期叮嘱，写一次，后面每轮它都记得；",
		"tour.stage.go.answer.idea": "「灵感」",
		"tour.stage.go.answer.ideaText": "是随手记点子的地方，挑中了一键就变成计划节点。",
		"tour.stage.go.placeholder": "说出你的想法…",
		"tour.stage.go.idea": "给我的博客加上暗色模式"
	};
	//#endregion
	//#region src/client/locales/index.ts
	const WORD_TABLES = {
		zh,
		en
	};
	//#endregion
	//#region src/client/locale.ts
	const LOCALE_NS = "superworker";
	const FALLBACK_LOCALE = "zh";
	function interpolate(template, params) {
		if (params === void 0) return template;
		return template.replace(/\{([A-Za-z0-9_]+)\}/gu, (whole, name) => {
			const value = params[name];
			return value === void 0 ? whole : String(value);
		});
	}
	function bundledWord(locale, key) {
		return WORD_TABLES[locale]?.[key] ?? zh[key] ?? key;
	}
	function bundledAt(locale) {
		return (key, params) => interpolate(bundledWord(locale, key), params);
	}
	function boundAt(bind, activeAt) {
		return (key, params) => {
			let said;
			try {
				said = bind(key);
			} catch {
				said = void 0;
			}
			return interpolate(said === void 0 || said === key ? bundledWord(activeAt(), key) : said, params);
		};
	}
	function createLocalePort() {
		const binding = upstreamBinding();
		let service = null;
		let bound = null;
		let active = "zh";
		let revision = 0;
		let lastActive = "zh";
		let lastRevision = void 0;
		const store = createStore(Object.freeze({
			active,
			revision,
			t: bundledAt(active)
		}));
		const publish = (nextActive, nextT, changed) => {
			if (!changed && nextActive === active && nextT === store.getSnapshot().t) return;
			active = nextActive;
			revision += 1;
			store.put(Object.freeze({
				active,
				revision,
				t: nextT
			}));
		};
		const stateOf = (held) => {
			try {
				const read = held.getSnapshot?.() ?? held.getLocale?.();
				const said = read?.active;
				return {
					active: typeof said === "string" && said.length > 0 ? said : "zh",
					revision: read?.revision
				};
			} catch (error) {
				return {
					active: "zh",
					revision: void 0
				};
			}
		};
		const detach = () => {
			binding.detach(() => {
				service = null;
				bound = null;
			});
		};
		const refresh = () => {
			const held = service;
			if (held === null) {
				publish("zh", bundledAt("zh"), true);
				return;
			}
			const now = stateOf(held);
			const translator = bound ?? bundledAt(now.active);
			const moved = now.active !== lastActive || now.revision !== lastRevision;
			lastActive = now.active;
			lastRevision = now.revision;
			publish(now.active, translator, moved);
		};
		return {
			getSnapshot: store.getSnapshot,
			subscribe: store.subscribe,
			attach(next) {
				detach();
				if (next === null) {
					publish("zh", bundledAt("zh"), true);
					return () => void 0;
				}
				service = next;
				for (const [locale, dict] of Object.entries(WORD_TABLES)) try {
					next.register(LOCALE_NS, locale, dict);
				} catch (error) {}
				try {
					const translate = next.bind(LOCALE_NS);
					bound = boundAt((key) => translate(key), () => active);
				} catch (error) {
					bound = null;
				}
				binding.bind(() => {
					const subscribe = next.subscribe;
					if (typeof subscribe !== "function") return null;
					const held = subscribe.call(next, refresh);
					return typeof held === "function" ? held : null;
				});
				const fresh = stateOf(next);
				lastActive = fresh.active;
				lastRevision = fresh.revision;
				publish(fresh.active, bound ?? bundledAt(fresh.active), true);
				return () => {
					if (service !== next) return;
					detach();
					lastActive = "zh";
					lastRevision = void 0;
					publish("zh", bundledAt("zh"), true);
				};
			}
		};
	}
	const DEFAULT_LOCALE_SOURCE = createLocalePort();
	const LocaleContext = import_react.createContext(DEFAULT_LOCALE_SOURCE);
	function LocaleProvider(props) {
		return import_react.createElement(LocaleContext.Provider, { value: props.source ?? DEFAULT_LOCALE_SOURCE }, props.children);
	}
	function useT() {
		const source = import_react.useContext(LocaleContext);
		return import_react.useSyncExternalStore(source.subscribe, source.getSnapshot, source.getSnapshot).t;
	}
	//#endregion
	//#region src/client/tab-row.tsx
	function SettingsDoor(props) {
		const word = useT()("common.settings");
		return import_react.createElement("button", {
			type: "button",
			className: "superworker-gear",
			id: "superworker-settings-door",
			"aria-label": word,
			title: word,
			"aria-pressed": props.active,
			"aria-controls": "pane-config",
			onClick: props.onPress
		}, import_react.createElement("svg", {
			viewBox: "0 0 16 16",
			width: "16",
			height: "16",
			"aria-hidden": "true",
			fill: "none",
			strokeWidth: "1.3"
		}, import_react.createElement("path", {
			d: "M8 9.75012C8.9665 9.75012 9.75 8.96662 9.75 8.00012C9.75 7.03362 8.9665 6.25012 8 6.25012C7.0335 6.25012 6.25 7.03362 6.25 8.00012C6.25 8.96662 7.0335 9.75012 8 9.75012Z",
			stroke: "currentColor"
		}), import_react.createElement("path", {
			d: "M13.0107 7.79377C12.9505 7.89401 12.9205 7.94413 12.9205 7.99951C12.9205 8.0549 12.9505 8.10502 13.0106 8.20528L13.9849 9.83006C14.045 9.93029 14.0751 9.9804 14.0751 10.0358C14.0751 10.0911 14.045 10.1413 13.9849 10.2415L13.0037 11.8777C12.9468 11.9726 12.9184 12.0201 12.8725 12.0461C12.8267 12.072 12.7713 12.072 12.6607 12.072H10.6704C10.5598 12.072 10.5045 12.072 10.4586 12.098C10.4128 12.1239 10.3843 12.1714 10.3274 12.2662L9.33825 13.9142C9.28133 14.009 9.25287 14.0564 9.20703 14.0823C9.16118 14.1083 9.10588 14.1083 8.99529 14.1083H7.00486C6.89426 14.1083 6.83896 14.1083 6.79312 14.0823C6.74727 14.0564 6.71881 14.009 6.6619 13.9142L5.67273 12.2662C5.61581 12.1714 5.58735 12.1239 5.54151 12.098C5.49566 12.072 5.44036 12.072 5.32977 12.072H3.33945C3.2288 12.072 3.17347 12.072 3.12761 12.0461C3.08176 12.0201 3.0533 11.9726 2.9964 11.8777L2.0152 10.2415C1.9551 10.1413 1.92505 10.0911 1.92505 10.0358C1.92505 9.9804 1.9551 9.93029 2.0152 9.83006L2.98951 8.20528C3.04963 8.10502 3.07969 8.0549 3.07969 7.99951C3.07968 7.94413 3.04961 7.89401 2.98946 7.79377L2.01529 6.17011C1.95514 6.06987 1.92507 6.01975 1.92507 5.96437C1.92506 5.90899 1.95512 5.85886 2.01524 5.7586L2.9964 4.1224C3.0533 4.0275 3.08176 3.98005 3.12761 3.95408C3.17347 3.92811 3.2288 3.92811 3.33945 3.92811H5.32977C5.44036 3.92811 5.49566 3.92811 5.54151 3.90216C5.58735 3.87621 5.61581 3.82879 5.67273 3.73397L6.6619 2.08599C6.71881 1.99116 6.74727 1.94375 6.79312 1.9178C6.83896 1.89185 6.89426 1.89185 7.00486 1.89185H8.99529C9.10588 1.89185 9.16118 1.89185 9.20703 1.9178C9.25287 1.94375 9.28133 1.99116 9.33825 2.08599L10.3274 3.73397C10.3843 3.82879 10.4128 3.87621 10.4586 3.90216C10.5045 3.92811 10.5598 3.92811 10.6704 3.92811H12.6607C12.7713 3.92811 12.8267 3.92811 12.8725 3.95408C12.9184 3.98005 12.9468 4.0275 13.0037 4.1224L13.9849 5.7586C14.045 5.85886 14.0751 5.90899 14.0751 5.96437C14.0751 6.01975 14.045 6.06987 13.9849 6.17011L13.0107 7.79377Z",
			stroke: "currentColor",
			strokeMiterlimit: "10"
		})));
	}
	function PinGlyph() {
		return import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "12",
			height: "12",
			"aria-hidden": "true"
		}, import_react.createElement("path", {
			d: "M4.5 1.7h3l-.45 2.9 1.45 1.25v.95h-5v-.95L4.95 4.6z",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.1",
			strokeLinejoin: "round"
		}), import_react.createElement("path", {
			d: "M6 6.9v3.4",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.1",
			strokeLinecap: "round"
		}));
	}
	function TabRow(props) {
		const t = useT();
		const [open, setOpen] = import_react.useState(false);
		const [dragId, setDragId] = import_react.useState(null);
		const [dropAt, setDropAt] = import_react.useState(null);
		const moreRef = import_react.useRef(null);
		const triggerRef = import_react.useRef(null);
		const handBack = import_react.useRef(false);
		const waiting = unpinnedViews(props.order, props.disabled);
		const waitingHere = waiting.includes(props.active) ? props.active : null;
		import_react.useEffect(() => {
			if (waiting.length === 0) setOpen(false);
		}, [waiting.length]);
		import_react.useEffect(() => {
			if (!open) return void 0;
			const away = (event) => {
				if (event.target instanceof Node && moreRef.current?.contains(event.target)) return;
				setOpen(false);
			};
			const key = (event) => {
				if (event.key !== "Escape") return;
				if (moreRef.current?.contains(event.target) === true) handBack.current = true;
				setOpen(false);
			};
			document.addEventListener("pointerdown", away);
			document.addEventListener("keydown", key);
			return () => {
				document.removeEventListener("pointerdown", away);
				document.removeEventListener("keydown", key);
			};
		}, [open]);
		import_react.useEffect(() => {
			if (open || !handBack.current) return;
			handBack.current = false;
			triggerRef.current?.focus();
		}, [open]);
		return import_react.createElement("div", { className: "superworker-tabs" }, import_react.createElement("div", {
			className: "superworker-tablist",
			role: "tablist",
			"aria-label": t("tabs.row.aria")
		}, props.order.map((id) => {
			const side = dragId === null || dragId === id || dropAt?.id !== id ? null : dropAt.side;
			return import_react.createElement("div", {
				key: id,
				role: "presentation",
				className: `superworker-tabwrap${dragId === id ? " is-dragging" : ""}${side === null ? "" : ` is-drop-${side}`}`,
				"data-view": id,
				draggable: true,
				onDragStart: (event) => {
					setDragId(id);
					const carrier = event.dataTransfer;
					if (carrier === null) return;
					carrier.setData("text/plain", id);
					carrier.effectAllowed = "move";
				},
				onDragEnd: () => {
					setDragId(null);
					setDropAt(null);
				},
				onDragOver: (event) => {
					if (dragId === null || dragId === id) return;
					event.preventDefault();
					const carrier = event.dataTransfer;
					if (carrier !== null) carrier.dropEffect = "move";
					const box = event.currentTarget.getBoundingClientRect();
					setDropAt({
						id,
						side: event.clientX < box.left + box.width / 2 ? "before" : "after"
					});
				},
				onDragLeave: () => {
					setDropAt((held) => held?.id === id ? null : held);
				},
				onDrop: (event) => {
					event.preventDefault();
					const from = dragId;
					const landed = dropAt?.id === id ? dropAt.side : "before";
					setDragId(null);
					setDropAt(null);
					if (from !== null && from !== id) props.onMove(from, id, landed);
				}
			}, import_react.createElement("button", {
				type: "button",
				className: "superworker-tab",
				id: `tab-${id}`,
				role: "tab",
				"aria-selected": id === props.active,
				"aria-controls": `pane-${id}`,
				onClick: () => props.onPick(id)
			}, t(VIEW_WORDS[id])), AUX_VIEW_IDS.includes(id) ? import_react.createElement("button", {
				type: "button",
				className: "superworker-tab-unpin",
				"aria-label": t("tabs.unpin.aria", { view: t(VIEW_WORDS[id]) }),
				title: t("tabs.unpin"),
				onClick: () => props.onUnpin(id)
			}, import_react.createElement("svg", {
				viewBox: "0 0 12 12",
				width: "10",
				height: "10",
				"aria-hidden": "true"
			}, import_react.createElement("path", {
				d: "M2.7 2.7l6.6 6.6M9.3 2.7l-6.6 6.6",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1.2",
				strokeLinecap: "round"
			}))) : null);
		})), waiting.length === 0 ? null : import_react.createElement("div", {
			className: "superworker-more",
			ref: moreRef
		}, import_react.createElement("button", {
			type: "button",
			className: "superworker-more-trigger",
			ref: triggerRef,
			"aria-expanded": open,
			"aria-controls": open ? "superworker-more-menu" : void 0,
			"data-current": waitingHere === null ? void 0 : "",
			onClick: () => setOpen((held) => !held)
		}, import_react.createElement("span", { className: "superworker-more-word" }, waitingHere === null ? t("tabs.more") : t(VIEW_WORDS[waitingHere])), import_react.createElement("span", {
			className: "superworker-more-caret",
			"aria-hidden": "true"
		}, import_react.createElement("svg", {
			viewBox: "0 0 16 16",
			width: "9",
			height: "9",
			"aria-hidden": "true"
		}, import_react.createElement("path", {
			d: "M2.6 6 13.4 6 8 13Z",
			fill: "currentColor"
		})))), open ? import_react.createElement("div", {
			className: "superworker-more-menu",
			id: "superworker-more-menu",
			role: "group",
			"aria-label": t("tabs.more.aria")
		}, waiting.map((id) => import_react.createElement("div", {
			key: id,
			className: "superworker-more-item",
			"data-view": id
		}, import_react.createElement("button", {
			type: "button",
			className: "superworker-more-pick",
			"aria-controls": `pane-${id}`,
			"aria-current": id === props.active ? "page" : void 0,
			onClick: () => {
				handBack.current = true;
				setOpen(false);
				props.onPick(id);
			}
		}, t(VIEW_WORDS[id])), import_react.createElement("button", {
			type: "button",
			className: "superworker-more-pin",
			"aria-label": t("tabs.pin.aria", { view: t(VIEW_WORDS[id]) }),
			title: t("tabs.pin"),
			onClick: () => props.onPin(id)
		}, import_react.createElement(PinGlyph, null))))) : null));
	}
	//#endregion
	//#region src/client/words.ts
	function unit(t, one, other, n) {
		return t(n === 1 ? one : other);
	}
	const NODE_WORDS = {
		todo: "state.todo",
		shelved: "state.shelved",
		completed: "state.done"
	};
	const GATE_WORDS = {
		shelved: "state.shelved",
		manual: "gate.manual",
		checkpoint: "gate.checkpoint"
	};
	const SOURCE_WORDS = {
		review: "source.review",
		"sw-split": "source.sw-split",
		"sw-issue-repair": "source.sw-issue-repair",
		"sw-test-audit": "source.sw-test-audit"
	};
	function sourceWord(t, insertedBy) {
		return t(SOURCE_WORDS[insertedBy] ?? "source.unknown");
	}
	const ISSUE_WORDS = {
		open: "issue.open",
		acknowledged: "issue.acknowledged",
		rejected: "issue.rejected",
		resolved: "issue.resolved"
	};
	function gateWord(t, gate) {
		return t(GATE_WORDS[gate.kind]);
	}
	function gateTitle(t, node, at) {
		if (node.gate === null) return "";
		const word = gateWord(t, node.gate);
		return node.gate.since === null ? word : `${word} · ${timeOf(t, node.gate.since, at)}`;
	}
	function momentTitle(t, node, at) {
		return node.stampAt === null ? "" : timeOf(t, node.stampAt, at);
	}
	function rowTitle(t, node, at, admitted) {
		const gate = gateTitle(t, node, at);
		return [node.gate !== null && node.gate.since !== null ? gate : [gate, momentTitle(t, node, at)].filter((one) => one.length > 0).join(" · "), admitted ? t("board.row.go") : ""].filter((one) => one.length > 0).join(" · ");
	}
	function issueWord(t, state) {
		return t(ISSUE_WORDS[state]);
	}
	function otherStatesWord(t, pool) {
		return [
			"acknowledged",
			"rejected",
			"resolved"
		].map((key) => `${issueWord(t, key)} ${String(pool.census[key])}`).join(" · ");
	}
	const SPARK_WORDS = {
		open: "spark.state.open",
		promoted: "spark.state.promoted",
		dropped: "spark.state.dropped"
	};
	function sparkWord(t, state) {
		return t(SPARK_WORDS[state]);
	}
	function closedSparksWord(t, census) {
		return ["promoted", "dropped"].map((key) => `${sparkWord(t, key)} ${String(census[key])}`).join(" · ");
	}
	function strandedTitle(t, cycleId, nodeId) {
		return t("cell.stranded", {
			cycle: cycleId,
			node: nodeId
		});
	}
	function instructionScopeWord(t, entry, nameOf) {
		if (entry.scope === "cycle") {
			if (entry.cycleId === null || entry.cycleId.length === 0) return t("workspace.ungrouped");
			return nameOf === void 0 ? entry.cycleId : nameOf(entry.cycleId);
		}
		return t("common.global");
	}
	function depsSentence(t, deps) {
		if (deps.ready) return {
			said: t("state.ready"),
			head: "",
			count: null,
			tail: ""
		};
		const count = deps.count ?? 0;
		const head = t("deps.owed.head");
		const tail = t("deps.owed.tail");
		return {
			said: `${head}${String(count)}${tail}`,
			head,
			count,
			tail
		};
	}
	function dayLabel(t, parts) {
		if (parts === null) return "";
		if (parts.unit === "today") return t("date.today");
		if (parts.unit === "yesterday") return t("date.yesterday");
		if (parts.unit === "before-yesterday") return t("date.before-yesterday");
		return t("date.month-day", {
			month: parts.month,
			day: parts.day
		});
	}
	function timeOf(t, moment, at) {
		return moment === null ? "--" : `${dayLabel(t, dayParts(moment, at))} ${clock(moment)}`;
	}
	function elapsedOf(t, seconds) {
		const parts = elapsedParts(seconds);
		if (parts === null) return "--";
		if (parts.unit === "seconds") return t("span.seconds", { seconds: parts.value });
		if (parts.unit === "minutes") return parts.rest === 0 ? t("span.minutes", { minutes: parts.value }) : t("span.minutes-seconds", {
			minutes: parts.value,
			seconds: parts.rest
		});
		return parts.rest === 0 ? t("span.hours", { hours: parts.value }) : t("span.hours-minutes", {
			hours: parts.value,
			minutes: parts.rest
		});
	}
	const STAMP_WORDS = {
		added: "stamp.added",
		started: "stamp.started",
		delivered: "stamp.delivered",
		shelved: "stamp.shelved"
	};
	const AGE_WORDS = {
		minutes: {
			one: "age.minutes.one",
			other: "age.minutes.other"
		},
		hours: {
			one: "age.hours.one",
			other: "age.hours.other"
		},
		days: {
			one: "age.days.one",
			other: "age.days.other"
		},
		months: {
			one: "age.months.one",
			other: "age.months.other"
		},
		years: {
			one: "age.years.one",
			other: "age.years.other"
		}
	};
	function stampOf(t, node, at) {
		const age = ageParts(node.stampAt, at);
		if (age === null) return "";
		if (age.unit === "now") return t(STAMP_WORDS[node.stampKind], { when: t("age.now") });
		const tier = AGE_WORDS[age.unit];
		const when = t(age.value === 1 ? tier.one : tier.other, { count: age.value });
		return t(STAMP_WORDS[node.stampKind], { when });
	}
	function legacyNoticeWords(t, reading) {
		if (!everySourceIs(reading, "legacy")) return null;
		return {
			title: t("panel.legacy.title"),
			body: t("panel.legacy.body"),
			link: t("panel.legacy.link")
		};
	}
	const PRESET_WORDS = {
		code: "common.preset.code",
		general: "common.preset.general"
	};
	function starterPresetWord(t, name) {
		return t(PRESET_WORDS[name]);
	}
	function presetStandingWords(t, preset) {
		if (preset.configUnreadable) return null;
		const label = preset.globalPreset === null ? t("config.preset.custom") : starterPresetWord(t, preset.globalPreset);
		if (preset.missingCode) return {
			said: t("config.preset.legacy"),
			complete: t("config.preset.complete", { preset: label })
		};
		if (preset.differsFromGlobal) return {
			said: t("config.preset.differs", { preset: label }),
			complete: null
		};
		return null;
	}
	const EMPTY_WORDS = {
		"no-nodes": "overview.empty.no-nodes",
		"no-session": "overview.empty.no-session",
		"no-window": "overview.empty.no-window"
	};
	function overviewEmptySaid(t, kind, running = 0) {
		if (kind === "no-window" && running > 0) return t("overview.empty.no-window-running", { count: running });
		return t(EMPTY_WORDS[kind]);
	}
	const FAILURE_WORDS = {
		"arg-not-allowed": "failure.arg-not-allowed",
		"root-not-string": "failure.root-not-string",
		"tool-refused": "failure.tool-refused",
		"scope-unknown": "failure.scope-unknown",
		"empty-text": "failure.empty-text",
		"no-session-service": "failure.no-session-service",
		"prompt-missing": "failure.prompt-missing",
		"open-failed": "failure.open-failed",
		"dispatch-refused": "failure.dispatch-refused",
		"no-operation": "failure.no-operation",
		"not-connected": "failure.not-connected",
		"no-write-channel": "failure.no-write-channel",
		"unparsable-answer": "failure.unparsable-answer",
		"transport-failed": "failure.transport-failed",
		"config-unreadable": "failure.config-unreadable",
		"config-write-failed": "failure.config-write-failed",
		"settings-refused": "failure.settings-refused",
		"settings-unwritable": "failure.settings-unwritable",
		"unstated": "failure.unstated"
	};
	function failureWord(t, failure) {
		const said = t(FAILURE_WORDS[failure.code], { detail: failure.detail ?? "" }).trim();
		return said.length > 0 ? said : t("failure.unstated");
	}
	//#endregion
	//#region src/client/failure.ts
	var RefusedError = class extends Error {
		failure;
		constructor(failure) {
			super(failure.detail === void 0 || failure.detail.length === 0 ? failure.code : failure.detail);
			this.name = "RefusedError";
			this.failure = failure;
		}
	};
	function failureOf(error) {
		if (error instanceof RefusedError) return error.failure;
		return {
			code: "transport-failed",
			detail: error instanceof Error ? error.message : String(error)
		};
	}
	//#endregion
	//#region src/client/outcome.ts
	function noteOf(outcome) {
		if (outcome.ok) return outcome.text.length > 0 ? {
			kind: "said",
			text: outcome.text
		} : null;
		return {
			kind: "failure",
			failure: {
				code: outcome.code,
				...outcome.detail !== void 0 ? { detail: outcome.detail } : {}
			}
		};
	}
	function failureNote(error) {
		return {
			kind: "failure",
			failure: failureOf(error)
		};
	}
	function writeToNote(run, hands) {
		return run().then((outcome) => {
			hands.note(noteOf(outcome));
			hands.after?.(outcome.ok);
			return outcome.ok;
		}, (error) => {
			hands.note(failureNote(error));
			hands.after?.(false);
			return false;
		});
	}
	//#endregion
	//#region src/client/workspaces.ts
	const EMPTY$1 = { items: [] };
	const NO_WORKSPACES = {
		getSnapshot: () => EMPTY$1,
		subscribe: () => () => void 0
	};
	function workspaceOf(items, sessionId) {
		if (sessionId === void 0 || sessionId.length === 0) return void 0;
		return items.find((item) => item.sessionIds.includes(sessionId));
	}
	//#endregion
	//#region src/client/session-events.ts
	const EMPTY = Object.freeze({});
	const NO_WINDOWS = {
		getSnapshot: () => EMPTY,
		getLive: () => EMPTY,
		subscribe: () => () => void 0,
		watch: () => void 0
	};
	Object.freeze([]);
	const FRAME_SIDE = .5;
	function railBarWidth(rows, lit) {
		return Math.min(10 + Math.max(0, rows) * 2 + (lit ? 8 : 0), 40);
	}
	function roomOf(height, head, foot) {
		return Math.max(0, Math.floor((height - 2 - head - foot) / 24));
	}
	const READING_CAPACITY = roomOf(380, 96, 20);
	function layoutOverview(input) {
		const { stage, mainRows, childRows } = input;
		const wantRail = input.legCount >= 2;
		const side = Math.max(wantRail ? 56 : 0, 8);
		const availW = Math.max(0, stage.width - side * 2 - 32);
		const fieldHeight = Math.min(380, Math.max(0, stage.height - 16));
		const preferredGapX = Math.max(96, Math.min(150, Math.round(availW * .1)));
		const gapX = Math.max(0, Math.min(preferredGapX, availW - 240 - 220));
		const rest = availW - gapX;
		let mainW;
		let childW;
		let shownGapX;
		if (rest >= 860) {
			mainW = 440;
			childW = 420;
			shownGapX = gapX;
		} else {
			const k = rest / 860;
			mainW = Math.round(440 * k);
			childW = Math.round(420 * k);
			shownGapX = gapX;
		}
		const childrenShown = childRows.length > 0 && availW >= 460;
		if (childrenShown && (mainW < 240 || childW < 220)) {
			mainW = Math.max(240, Math.min(mainW, rest - 220));
			childW = Math.max(220, rest - mainW);
		}
		const railVisible = wantRail;
		if (!childrenShown) {
			mainW = Math.max(Math.min(240, availW), Math.min(440, availW));
			childW = 0;
			shownGapX = 0;
		}
		const fieldWidth = mainW + shownGapX + childW;
		const centred = Math.floor((stage.width - fieldWidth - 32) / 2) + 32;
		const fieldLeft = Math.max(side, Math.min(centred, stage.width - fieldWidth));
		const fieldTop = Math.max(0, Math.floor((stage.height - fieldHeight) / 2));
		const plateOut = Math.max(0, Math.min(32, fieldLeft - side));
		const mainH = Math.min(fieldHeight, 96 + Math.max(0, mainRows) * 24 + 20 + 2);
		const main = {
			left: fieldLeft,
			top: fieldTop + Math.round((fieldHeight - mainH) / 2),
			width: mainW,
			height: mainH,
			rowsRoom: roomOf(mainH, 96, 20)
		};
		const children = [];
		const n = childrenShown ? childRows.length : 0;
		if (n > 0) {
			const least = 70;
			const even = Math.max(0, Math.floor((fieldHeight - 12 * (n - 1)) / n));
			const share = fieldHeight >= least * n ? Math.max(least, even) : even;
			const heights = childRows.map((rows) => Math.min(share, 32 + Math.max(0, rows) * 24 + 12 + 2));
			const stack = heights.reduce((a, b) => a + b, 0);
			const gapY = n > 1 ? Math.max(0, Math.min(12, Math.floor((fieldHeight - stack) / (n - 1)))) : 0;
			const total = stack + gapY * (n - 1);
			let y = fieldTop + Math.round((fieldHeight - total) / 2);
			const childLeft = fieldLeft + mainW + shownGapX;
			for (const h of heights) {
				children.push({
					left: childLeft,
					top: y,
					width: childW,
					height: h,
					rowsRoom: roomOf(h, 32, 12)
				});
				y += h + gapY;
			}
		}
		return {
			fieldLeft,
			fieldTop,
			fieldWidth,
			fieldHeight,
			main,
			children,
			plateOut,
			railVisible
		};
	}
	const MARK_CHECK_STROKE = 1.09;
	function layoutMark(input) {
		const { width, height, head, foot, size, stroke } = input;
		const bandTop = Math.min(head, height);
		const bandBottom = Math.max(bandTop, height - foot);
		const bandWidth = Math.max(0, width - 24 - 20);
		const left = 24 + Math.round((bandWidth - size) / 2);
		const top = bandTop + Math.round((bandBottom - bandTop - size) / 2);
		return {
			left: Math.max(0, Math.min(left, width - size)),
			top: Math.max(0, Math.min(top, height - size)),
			size,
			stroke
		};
	}
	function layoutFault(input) {
		const { width, height, head, foot } = input;
		const bandTop = Math.min(head, height);
		const bandBottom = Math.max(bandTop, height - foot);
		const top = bandTop + Math.round((bandBottom - bandTop - 20) / 2);
		return {
			left: 24,
			top: Math.max(0, Math.min(top, height - 20)),
			width: Math.max(0, width - 24 - 20),
			height: 20
		};
	}
	function layoutRing(input) {
		const cellLeft = input.width - 16 - 20;
		const left = Math.max(0, cellLeft) + Math.round(5);
		return {
			left: Math.max(0, Math.min(left, input.width - 10)),
			top: 7 + Math.round(5),
			size: 10
		};
	}
	const LINK_DOT_R = 2.5;
	function layoutLink(input) {
		const { main, child, rowIndex, rowCount, gap } = input;
		if (child.width <= 0) return void 0;
		const fromX = main.left + main.width;
		if (child.left < fromX) return void 0;
		if (gap < 0) return void 0;
		if (rowIndex === void 0 || !Number.isInteger(rowIndex) || rowIndex < 0) return void 0;
		if (!Number.isInteger(rowCount) || rowIndex >= rowCount) return void 0;
		const visible = Math.min(rowCount, main.rowsRoom);
		const slot = rowIndex - (rowCount - visible);
		if (slot < 0 || slot >= visible) return void 0;
		const feedBottom = main.top + main.height - FRAME_SIDE - 20;
		const fromY = feedBottom - (rowCount - 1 - rowIndex) * 24 - 12;
		if (fromY < main.top + 96 || fromY > feedBottom) return void 0;
		const toX = child.left;
		const toY = child.top + child.height / 2;
		const midX = fromX + gap / 2;
		const dy = toY - fromY;
		if (dy === 0) return {
			d: `M${fromX} ${fromY} H${toX}`,
			fromX,
			fromY,
			toX,
			toY
		};
		const bend = Math.max(0, Math.min(12, Math.abs(dy), gap / 2));
		const dir = dy > 0 ? 1 : -1;
		return {
			d: bend === 0 ? `M${fromX} ${fromY} H${midX} V${toY} H${toX}` : `M${fromX} ${fromY} H${midX - bend} Q${midX} ${fromY} ${midX} ${fromY + dir * bend} V${toY} H${toX}`,
			fromX,
			fromY,
			toX,
			toY
		};
	}
	const BORN_SCALE = .28;
	function layoutBirth(input) {
		if (input.main || input.link === void 0) return void 0;
		return {
			x: input.link.fromX,
			y: input.link.fromY
		};
	}
	function layoutSpill(input) {
		const { children, hiddenChildren } = input;
		const first = children[0];
		if (hiddenChildren <= 0 || first === void 0) return void 0;
		const top = first.top - 10 - 12;
		if (top < 0) return void 0;
		return {
			left: first.left + first.width - 40,
			top,
			width: 40,
			height: 12
		};
	}
	//#endregion
	//#region src/client/timed-marks.ts
	function useTimedMarks(onExpire) {
		const [held, setHeld] = import_react.useState(() => new Set());
		const [, shedPass] = import_react.useState(0);
		const waits = import_react.useRef(new Map());
		const expire = import_react.useRef(onExpire);
		expire.current = onExpire;
		import_react.useEffect(() => () => {
			for (const wait of waits.current.values()) clearTimeout(wait.timer);
			waits.current.clear();
		}, []);
		const arm = (id, until) => {
			const wait = waits.current.get(id);
			if (wait !== void 0 && wait.until === until) return;
			if (wait !== void 0) clearTimeout(wait.timer);
			const timer = setTimeout(() => {
				waits.current.delete(id);
				setHeld((marked) => {
					if (!marked.has(id)) return marked;
					const next = new Set(marked);
					next.delete(id);
					return next;
				});
				shedPass((pass) => pass + 1);
				expire.current?.(id);
			}, Math.max(0, until - Date.now()));
			waits.current.set(id, {
				until,
				timer
			});
		};
		const hold = (ids, span) => {
			const at = Date.now();
			const marked = [];
			for (const id of ids) marked.push(id);
			for (const id of marked) arm(id, at + span);
			setHeld((standing) => {
				const next = new Set(standing);
				for (const id of marked) if (!standing.has(id)) next.add(id);
				return next.size === standing.size ? standing : next;
			});
		};
		const holdUntil = (ids, untilOf) => {
			for (const id of ids) arm(id, untilOf(id));
		};
		const shed = (ids) => {
			const taken = new Set(ids);
			for (const id of taken) {
				const wait = waits.current.get(id);
				if (wait === void 0) continue;
				clearTimeout(wait.timer);
				waits.current.delete(id);
			}
			setHeld((standing) => {
				const kept = [...standing].filter((id) => !taken.has(id));
				return kept.length === standing.size ? standing : new Set(kept);
			});
		};
		const end = () => {
			for (const wait of waits.current.values()) clearTimeout(wait.timer);
			waits.current.clear();
			setHeld((standing) => standing.size === 0 ? standing : new Set());
		};
		return {
			held,
			hold,
			holdUntil,
			shed,
			end
		};
	}
	//#endregion
	//#region src/client/marks.tsx
	function runningTitle(t, node) {
		return node.elapsedSeconds === null ? t("state.running") : t("marks.running.elapsed", { elapsed: elapsedOf(t, node.elapsedSeconds) });
	}
	function CheckGlyph(props) {
		return import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: props.size,
			height: props.size,
			"aria-hidden": "true"
		}, import_react.createElement("path", {
			d: "M2.5 6.5l2.4 2.4 4.6-5.4",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: props.stroke,
			strokeLinecap: "round",
			strokeLinejoin: "round"
		}));
	}
	function PauseGlyph(props) {
		return import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: props.size,
			height: props.size,
			"aria-hidden": "true"
		}, import_react.createElement("path", {
			d: "M4.6 2.6v6.8M7.4 2.6v6.8",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: props.stroke,
			strokeLinecap: "round"
		}));
	}
	function FaultGlyph(props) {
		return import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: props.size,
			height: props.size,
			"aria-hidden": "true"
		}, import_react.createElement("circle", {
			cx: "6",
			cy: "6",
			r: "4",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: props.stroke
		}), import_react.createElement("path", {
			d: "M6 3.8v2.8",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: props.stroke,
			strokeLinecap: "round"
		}), import_react.createElement("circle", {
			cx: "6",
			cy: "8.2",
			r: "0.9",
			fill: "currentColor"
		}));
	}
	const BUCKET_CLASSES = {
		gate: "is-gate",
		shelved: "is-gate",
		run: "is-run",
		todo: "is-next",
		done: "is-done"
	};
	function BucketMark(props) {
		return import_react.createElement("span", {
			className: `superworker-state ${BUCKET_CLASSES[props.bucket]}`,
			title: props.title
		}, props.bucket === "gate" || props.bucket === "shelved" ? import_react.createElement(PauseGlyph, {
			stroke: 1.7,
			size: 12
		}) : null, props.bucket === "done" ? import_react.createElement(CheckGlyph, {
			stroke: 1.6,
			size: 12
		}) : null);
	}
	function StateMark(props) {
		const t = useT();
		const { node } = props;
		if (props.dead !== void 0 && props.dead !== null && props.dead.length > 0) return import_react.createElement(StrandedMark, {
			cycleId: props.dead,
			nodeId: node.id
		});
		const bucket = bucketOf(node);
		if (bucket === "gate" || bucket === "shelved") return import_react.createElement(BucketMark, {
			bucket,
			title: gateTitle(t, node, props.at)
		});
		if (bucket === "run") return import_react.createElement(BucketMark, {
			bucket,
			title: runningTitle(t, node)
		});
		if (bucket === "todo") return import_react.createElement(BucketMark, {
			bucket,
			title: t("state.next")
		});
		return import_react.createElement(BucketMark, {
			bucket,
			title: t("state.done")
		});
	}
	function StrandedMark(props) {
		const t = useT();
		return import_react.createElement("span", {
			className: "superworker-state is-dead",
			title: strandedTitle(t, props.cycleId, props.nodeId)
		});
	}
	function DepsChip(props) {
		const t = useT();
		const deps = readDeps(props.node);
		if (deps === null) return null;
		const said = depsSentence(t, deps);
		return import_react.createElement("span", { className: `superworker-deps${deps.ready ? " is-ready" : ""}` }, said.head, said.count === null ? null : import_react.createElement("b", { className: "superworker-num" }, String(said.count)), said.tail);
	}
	//#endregion
	//#region src/client/config-rows.ts
	const SCOPE_WORDS = {
		project: "config.scope.project",
		line: "config.scope.line"
	};
	const UNLIMITED_VALUE = "unlimited";
	const PLAIN_NUM_KEYS = ["test_seconds_limit", "split_line_threshold"];
	const CONFIG_OPTION_WORDS = {
		answer: {
			plain: "config.option.answer.plain",
			technical: "config.option.answer.technical"
		},
		on_review_limit: {
			stop: "config.option.on_review_limit.stop",
			continue: "config.option.on_review_limit.continue"
		},
		test_tier: {
			full: "config.option.test_tier.full",
			minimal: "config.option.test_tier.minimal"
		},
		when_shelved: {
			stop: "config.option.when_shelved.stop",
			continue: "config.option.when_shelved.continue"
		},
		worktree_mode: {
			off: "config.option.worktree_mode.off",
			fork: "config.option.worktree_mode.fork",
			reuse: "config.option.worktree_mode.reuse"
		},
		test_audit_delete: {
			conservative: "config.option.test_audit_delete.conservative",
			strict: "config.option.test_audit_delete.strict"
		}
	};
	function localizedConfigOption(t, knob, option) {
		const key = CONFIG_OPTION_WORDS[knob]?.[option];
		return key === void 0 ? option : t(key);
	}
	function kitSwitchOf(entries) {
		return entries["code"];
	}
	const PLUGIN_SWITCH_KEYS = {
		issue: ["issue_pool", "issue_repair"],
		"file-split": ["file_split"],
		"test-audit": ["test_audit"]
	};
	function dependencyGateOf(key, entry, entries) {
		if (key === "code") return void 0;
		const declared = entry?.requires;
		if (declared !== void 0) {
			for (const parent of declared) {
				const knob = entries[parent];
				if (knob === void 0 || knob.value !== "on") return { knob: parent };
			}
			return;
		}
		if (KIT_KNOB_KEYS.includes(key)) {
			const kit = kitSwitchOf(entries);
			if (kit !== void 0 && kit.value !== "on") return { knob: "code" };
		}
	}
	const CONFIG_PLUGINS = [
		{
			switches: ["issue_pool", "issue_repair"],
			limit: "issue_pool_weight_limit",
			parent: "code"
		},
		{
			switches: ["test_audit"],
			limit: "test_seconds_limit",
			extras: ["test_audit_delete", "test_audit_split"],
			parent: "code"
		},
		{
			switches: ["review_auto"],
			limit: "max_review_rounds"
		},
		{
			switches: ["file_split"],
			limit: "split_line_threshold",
			parent: "code"
		}
	];
	Object.entries(PLUGIN_SWITCH_KEYS).filter(([, switches]) => CONFIG_PLUGINS.some((plugin) => plugin.parent === "code" && plugin.switches.some((key) => switches.includes(key)))).map(([id]) => id);
	const KNOWN_CONFIG_ROWS = {
		worktree_mode: {
			key: "worktree_mode",
			name: "config.row.worktree_mode.name",
			caption: "config.row.worktree_mode.caption",
			kind: "pick"
		},
		code: {
			key: "code",
			name: "config.row.code.name",
			caption: "config.row.code.caption",
			kind: "toggle"
		},
		test_tier: {
			key: "test_tier",
			name: "config.row.test_tier.name",
			caption: "config.row.test_tier.caption",
			kind: "pick"
		},
		doc_sync: {
			key: "doc_sync",
			name: "config.row.doc_sync.name",
			caption: "config.row.doc_sync.caption",
			kind: "toggle"
		},
		answer: {
			key: "answer",
			name: "config.row.answer.name",
			caption: "config.row.answer.caption",
			kind: "pick"
		},
		node_review_rounds: {
			key: "node_review_rounds",
			name: "config.row.node_review_rounds.name",
			caption: "config.row.node_review_rounds.caption",
			kind: "num",
			min: 0,
			modeCount: true,
			fixedWord: "config.count.fixed"
		},
		on_review_limit: {
			key: "on_review_limit",
			name: "config.row.on_review_limit.name",
			caption: "config.row.on_review_limit.caption",
			kind: "pick"
		},
		model: {
			key: "model",
			name: "config.row.model.name",
			caption: "config.row.model.caption",
			kind: "model"
		},
		max_agents: {
			key: "max_agents",
			name: "config.row.max_agents.name",
			caption: "config.row.max_agents.caption",
			kind: "num"
		},
		parallel: {
			key: "parallel",
			name: "config.row.parallel.name",
			caption: "config.row.parallel.caption",
			kind: "num"
		},
		when_shelved: {
			key: "when_shelved",
			name: "config.row.when_shelved.name",
			caption: "config.row.when_shelved.caption",
			kind: "pick"
		},
		issue_repair: {
			key: "issue_repair",
			name: "config.row.issue_repair.name",
			caption: "config.row.issue_repair.caption",
			kind: "toggle"
		},
		issue_pool: {
			key: "issue_pool",
			name: "config.row.issue_pool.name",
			caption: "config.row.issue_pool.caption",
			kind: "toggle"
		},
		issue_pool_weight_limit: {
			key: "issue_pool_weight_limit",
			name: "config.row.issue_pool_weight_limit.name",
			caption: "config.row.issue_pool_weight_limit.caption",
			kind: "num"
		},
		test_audit: {
			key: "test_audit",
			name: "config.row.test_audit.name",
			caption: "config.row.test_audit.caption",
			kind: "toggle"
		},
		test_seconds_limit: {
			key: "test_seconds_limit",
			name: "config.row.test_seconds_limit.name",
			caption: "config.row.test_seconds_limit.caption",
			kind: "num"
		},
		test_audit_delete: {
			key: "test_audit_delete",
			name: "config.row.test_audit_delete.name",
			caption: "config.row.test_audit_delete.caption",
			kind: "pick"
		},
		test_audit_split: {
			key: "test_audit_split",
			name: "config.row.test_audit_split.name",
			caption: "config.row.test_audit_split.caption",
			kind: "toggle"
		},
		review_auto: {
			key: "review_auto",
			name: "config.row.review_auto.name",
			caption: "config.row.review_auto.caption",
			kind: "toggle"
		},
		max_review_rounds: {
			key: "max_review_rounds",
			name: "config.row.max_review_rounds.name",
			caption: "config.row.max_review_rounds.caption",
			kind: "num",
			min: 1,
			modeCount: true,
			fixedWord: "config.count.custom"
		},
		file_split: {
			key: "file_split",
			name: "config.row.file_split.name",
			caption: "config.row.file_split.caption",
			kind: "toggle"
		},
		split_line_threshold: {
			key: "split_line_threshold",
			name: "config.row.split_line_threshold.name",
			caption: "config.row.split_line_threshold.caption",
			kind: "num"
		}
	};
	const PROJECT_COMMON_KEYS = [
		"model",
		"parallel",
		"when_shelved",
		"max_agents"
	];
	const KIT_KNOB_KEYS = [
		"code",
		"test_tier",
		"doc_sync"
	];
	const PROJECT_REVIEW_KEYS = ["node_review_rounds", "on_review_limit"];
	const PROJECT_SETTINGS_KEYS = ["worktree_mode", "answer"];
	const LINE_COMMON_KEYS = [
		"model",
		"parallel",
		"when_shelved"
	];
	const UNREGISTERED_CAPTION = "config.unregistered-caption";
	function unregisteredRow(key) {
		return {
			key,
			name: null,
			caption: UNREGISTERED_CAPTION,
			kind: "text"
		};
	}
	const KNOWN_LINE_ROWS = {
		model: {
			key: "model",
			name: "config.line.row.model.name",
			caption: "config.line.row.model.caption",
			kind: "model"
		},
		parallel: {
			key: "parallel",
			name: "config.line.row.parallel.name",
			caption: "config.line.row.parallel.caption",
			kind: "num"
		},
		when_shelved: {
			key: "when_shelved",
			name: "config.line.row.when_shelved.name",
			caption: "config.line.row.when_shelved.caption",
			kind: "pick"
		}
	};
	const KNOWN_LINE_CAPTIONS = {
		code: "config.line.row.code.caption",
		test_tier: "config.line.row.test_tier.caption",
		doc_sync: "config.line.row.doc_sync.caption",
		node_review_rounds: "config.line.row.node_review_rounds.caption",
		on_review_limit: "config.line.row.on_review_limit.caption",
		issue_repair: "config.line.row.issue_pool.caption",
		issue_pool: "config.line.row.issue_pool.caption",
		issue_pool_weight_limit: "config.line.row.issue_pool_weight_limit.caption",
		test_audit: "config.line.row.test_audit.caption",
		test_seconds_limit: "config.line.row.test_seconds_limit.caption",
		test_audit_delete: "config.line.row.test_audit_delete.caption",
		test_audit_split: "config.line.row.test_audit_split.caption",
		review_auto: "config.line.row.review_auto.caption",
		max_review_rounds: "config.line.row.max_review_rounds.caption",
		file_split: "config.line.row.file_split.caption",
		split_line_threshold: "config.line.row.split_line_threshold.caption"
	};
	function takesLineLayer(entry) {
		return entry?.layers?.includes("cycle") ?? false;
	}
	function takesProjectLayer(entry) {
		return entry?.layers === void 0 || entry.layers.includes("project");
	}
	function unstated(value) {
		return value === void 0 || value.length === 0 || value === "-";
	}
	function overriddenOn(entry, scope, globalEntry) {
		if (entry === void 0) return false;
		if (scope === "line") return entry.layer === "cycle";
		if (entry.layer !== "project") return false;
		if (globalEntry !== void 0 && entry.value === globalEntry.value) return false;
		return true;
	}
	function switchKeyOf(plugin, entries) {
		for (const key of plugin.switches) if (entries[key] !== void 0) return key;
		return null;
	}
	function pluginReadingOf(plugin, entries) {
		const switchKey = switchKeyOf(plugin, entries);
		if (switchKey === null) return null;
		const switchEntry = entries[switchKey];
		const limitEntry = entries[plugin.limit];
		const on = switchEntry?.value === "on";
		const gate = dependencyGateOf(switchKey, switchEntry, entries);
		const plug = {
			switchKey,
			limitKey: plugin.limit,
			on,
			gated: gate !== void 0
		};
		return {
			switchKey,
			switchEntry,
			limitKey: plugin.limit,
			limitEntry,
			plug
		};
	}
	function rowFor(known, entry) {
		if (known.kind !== "pick") return known;
		const options = entry?.options;
		return options !== void 0 && options.length > 0 ? {
			...known,
			options
		} : {
			...known,
			kind: "text"
		};
	}
	function withGate(row, entry, entries) {
		const gate = dependencyGateOf(row.key, entry, entries);
		return gate === void 0 ? row : {
			...row,
			gate
		};
	}
	function pluginSwitchRowOf(reading, scope) {
		const base = KNOWN_CONFIG_ROWS[reading.switchKey] ?? unregisteredRow(reading.switchKey);
		const caption = scope === "line" ? KNOWN_LINE_CAPTIONS[reading.switchKey] ?? base.caption : base.caption;
		return rowFor({
			...base,
			caption,
			plug: reading.plug
		}, reading.switchEntry);
	}
	function pluginLimitRowOf(reading, scope) {
		const base = KNOWN_CONFIG_ROWS[reading.limitKey] ?? unregisteredRow(reading.limitKey);
		const caption = scope === "line" ? KNOWN_LINE_CAPTIONS[reading.limitKey] ?? base.caption : base.caption;
		return rowFor({
			...base,
			caption,
			plug: reading.plug
		}, reading.limitEntry);
	}
	function rowsOfKeys(keys, entries, describe) {
		const rows = [];
		for (const key of keys) {
			const entry = entries[key];
			if (entry === void 0) continue;
			const known = describe(key);
			if (known === void 0) continue;
			rows.push(rowFor(known, entry));
		}
		return rows;
	}
	function kitRowsOf(entries, scope) {
		const knobs = rowsOfKeys(KIT_KNOB_KEYS, entries, (key) => {
			const known = KNOWN_CONFIG_ROWS[key];
			if (known === void 0) return void 0;
			const caption = scope === "line" ? KNOWN_LINE_CAPTIONS[key] ?? known.caption : known.caption;
			return {
				...known,
				caption
			};
		}).map((row) => withGate(row, entries[row.key], entries));
		const switches = [];
		for (const plugin of CONFIG_PLUGINS) {
			if (plugin.parent === void 0) continue;
			const reading = pluginReadingOf(plugin, entries);
			if (reading === null) continue;
			const row = pluginSwitchRowOf(reading, scope);
			switches.push(reading.plug.gated ? {
				...row,
				gate: { knob: plugin.parent }
			} : row);
		}
		return [...knobs, ...switches];
	}
	function reviewRowsOf(entries, scope) {
		return rowsOfKeys(PROJECT_REVIEW_KEYS, entries, (key) => {
			const known = KNOWN_CONFIG_ROWS[key];
			if (known === void 0) return void 0;
			const caption = scope === "line" ? KNOWN_LINE_CAPTIONS[key] ?? known.caption : known.caption;
			return {
				...known,
				caption
			};
		}).map((row) => withGate(row, entries[row.key], entries));
	}
	function leftoverRowOf(key, entry, scope) {
		if (scope === "line") {
			const line = KNOWN_LINE_ROWS[key];
			if (line !== void 0) return rowFor(line, entry);
			const lineCaption = KNOWN_LINE_CAPTIONS[key];
			const known = KNOWN_CONFIG_ROWS[key];
			if (known !== void 0) return rowFor(lineCaption === void 0 ? known : {
				...known,
				caption: lineCaption
			}, entry);
			return rowFor(unregisteredRow(key), entry);
		}
		const known = KNOWN_CONFIG_ROWS[key];
		return rowFor(known ?? unregisteredRow(key), entry);
	}
	function anyOverridden(rows, entries, scope) {
		return rows.some((row) => overriddenOn(entries[row.key], scope));
	}
	function projectPageOf(entries) {
		const scope = "project";
		const placed = new Set([
			...PROJECT_COMMON_KEYS,
			...PROJECT_SETTINGS_KEYS,
			...KIT_KNOB_KEYS,
			...PROJECT_REVIEW_KEYS
		]);
		const common = rowsOfKeys(PROJECT_COMMON_KEYS, entries, (key) => KNOWN_CONFIG_ROWS[key]);
		const kit = kitRowsOf(entries, scope);
		for (const row of kit) placed.add(row.key);
		const review = reviewRowsOf(entries, scope);
		const plugins = [];
		const thresholds = [];
		const kitPlugins = [];
		let acceptance = null;
		for (const plugin of CONFIG_PLUGINS) {
			if (plugin.parent !== void 0) {
				const reading = pluginReadingOf(plugin, entries);
				if (reading !== null) {
					const switchRow = {
						...pluginSwitchRowOf(reading, scope),
						...reading.plug.gated ? { gate: { knob: plugin.parent } } : {}
					};
					let limitRow = null;
					if (reading.plug.on && reading.limitEntry !== void 0) {
						placed.add(reading.limitKey);
						const rawLimit = pluginLimitRowOf(reading, scope);
						limitRow = reading.plug.gated ? {
							...rawLimit,
							gate: { knob: plugin.parent }
						} : rawLimit;
						thresholds.push(limitRow);
					} else placed.add(reading.limitKey);
					const extraRows = [];
					for (const extraKey of plugin.extras ?? []) {
						placed.add(extraKey);
						const extraEntry = entries[extraKey];
						if (reading.plug.on && extraEntry !== void 0) {
							const rawExtra = leftoverRowOf(extraKey, extraEntry, scope);
							const extraRow = reading.plug.gated ? {
								...rawExtra,
								gate: { knob: plugin.parent }
							} : rawExtra;
							extraRows.push(extraRow);
							thresholds.push(extraRow);
						}
					}
					kitPlugins.push({
						switchRow,
						limitRow,
						...extraRows.length > 0 ? { extraRows } : {}
					});
				}
				continue;
			}
			const reading = pluginReadingOf(plugin, entries);
			if (reading === null) continue;
			placed.add(reading.switchKey);
			const switchRow = pluginSwitchRowOf(reading, scope);
			plugins.push(switchRow);
			let limitRow = null;
			if (!reading.plug.on) placed.add(reading.limitKey);
			else if (reading.limitEntry !== void 0) {
				placed.add(reading.limitKey);
				limitRow = pluginLimitRowOf(reading, scope);
				thresholds.push(limitRow);
			}
			if (reading.switchKey === "review_auto") acceptance = {
				switchRow,
				limitRow
			};
		}
		const settings = rowsOfKeys(PROJECT_SETTINGS_KEYS, entries, (key) => KNOWN_CONFIG_ROWS[key]);
		const leftovers = Object.entries(entries).filter(([key, entry]) => !placed.has(key) && takesProjectLayer(entry)).map(([key, entry]) => leftoverRowOf(key, entry, scope));
		const rows = [...settings, ...leftovers];
		const kitSwitch = kit.find((row) => row.key === "code") ?? null;
		const kitKnobs = kit.filter((row) => row.key === "test_tier" || row.key === "doc_sync");
		return {
			scope,
			common,
			kit,
			review,
			plugins,
			advanced: {
				rows,
				thresholds,
				touched: anyOverridden([...rows, ...thresholds], entries, scope)
			},
			modules: {
				kitSwitch,
				kitKnobs,
				kitPlugins,
				reviewRows: review,
				acceptance,
				generalRows: rows
			}
		};
	}
	function linePageOf(entries) {
		const scope = "line";
		const placed = new Set(LINE_COMMON_KEYS);
		const common = rowsOfKeys(LINE_COMMON_KEYS, entries, (key) => KNOWN_LINE_ROWS[key]);
		const kit = kitRowsOf(entries, scope).filter((row) => takesLineLayer(entries[row.key]));
		const review = reviewRowsOf(entries, scope).filter((row) => takesLineLayer(entries[row.key]));
		for (const row of [...kit, ...review]) placed.add(row.key);
		const rows = [];
		const thresholds = [];
		const kitPlugins = [];
		let acceptance = null;
		for (const plugin of CONFIG_PLUGINS) {
			if (plugin.parent !== void 0) {
				const switchKey = switchKeyOf(plugin, entries);
				if (switchKey === null) continue;
				const reading = pluginReadingOf(plugin, entries);
				if (reading === null) continue;
				const switchRow = {
					...pluginSwitchRowOf(reading, scope),
					...reading.plug.gated ? { gate: { knob: plugin.parent } } : {}
				};
				let limitRow = null;
				if (!reading.plug.on || reading.limitEntry === void 0 || !takesLineLayer(reading.limitEntry)) placed.add(reading.limitKey);
				else {
					placed.add(reading.limitKey);
					const rawLimit = pluginLimitRowOf(reading, scope);
					limitRow = reading.plug.gated ? {
						...rawLimit,
						gate: { knob: plugin.parent }
					} : rawLimit;
					thresholds.push(limitRow);
				}
				const extraRows = [];
				for (const extraKey of plugin.extras ?? []) {
					placed.add(extraKey);
					const extraEntry = entries[extraKey];
					if (reading.plug.on && extraEntry !== void 0 && takesLineLayer(extraEntry)) {
						const rawExtra = leftoverRowOf(extraKey, extraEntry, scope);
						const extraRow = reading.plug.gated ? {
							...rawExtra,
							gate: { knob: plugin.parent }
						} : rawExtra;
						extraRows.push(extraRow);
						thresholds.push(extraRow);
					}
				}
				if (takesLineLayer(entries[switchKey])) kitPlugins.push({
					switchRow,
					limitRow,
					...extraRows.length > 0 ? { extraRows } : {}
				});
				continue;
			}
			const switchKey = switchKeyOf(plugin, entries);
			if (switchKey === null || !takesLineLayer(entries[switchKey])) continue;
			const reading = pluginReadingOf(plugin, entries);
			if (reading === null) continue;
			placed.add(reading.switchKey);
			const switchRow = pluginSwitchRowOf(reading, scope);
			rows.push(switchRow);
			placed.add(reading.limitKey);
			let limitRow = null;
			if (reading.plug.on && reading.limitEntry !== void 0 && takesLineLayer(reading.limitEntry)) {
				limitRow = pluginLimitRowOf(reading, scope);
				thresholds.push(limitRow);
			}
			if (reading.switchKey === "review_auto") acceptance = {
				switchRow,
				limitRow
			};
		}
		const leftovers = [];
		for (const [key, entry] of Object.entries(entries)) {
			if (placed.has(key) || !takesLineLayer(entry)) continue;
			placed.add(key);
			const row = leftoverRowOf(key, entry, scope);
			rows.push(row);
			leftovers.push(row);
		}
		const kitSwitch = kit.find((row) => row.key === "code") ?? null;
		const kitKnobs = kit.filter((row) => row.key === "test_tier" || row.key === "doc_sync");
		return {
			scope,
			common,
			kit,
			review,
			plugins: [],
			advanced: {
				rows,
				thresholds,
				touched: anyOverridden([
					...kit,
					...review,
					...rows,
					...thresholds
				], entries, scope)
			},
			modules: {
				kitSwitch,
				kitKnobs,
				kitPlugins,
				reviewRows: review,
				acceptance,
				generalRows: leftovers
			}
		};
	}
	function configPageOf(scope, entries) {
		return scope === "line" ? linePageOf(entries) : projectPageOf(entries);
	}
	function rowWords(t, row) {
		return {
			name: row.name === null ? row.key : t(row.name),
			caption: t(row.caption)
		};
	}
	function routeGroupsOf(routes) {
		const groups = [];
		const at = new Map();
		for (const route of routes) {
			const value = `${route.provider}/${route.model}`;
			const index = at.get(route.provider);
			if (index === void 0) {
				at.set(route.provider, groups.length);
				groups.push({
					provider: route.provider,
					name: route.providerName,
					models: [{
						value,
						name: route.name
					}]
				});
				continue;
			}
			const held = groups[index];
			if (held !== void 0) groups[index] = {
				...held,
				models: [...held.models, {
					value,
					name: route.name
				}]
			};
		}
		return groups;
	}
	function routeState(entry, routes) {
		const held = entry?.value ?? "";
		if (unstated(held)) return {
			value: "",
			unset: true,
			extra: null
		};
		return {
			value: held,
			unset: false,
			extra: routes.some((route) => `${route.provider}/${route.model}` === held) ? null : held
		};
	}
	function pickState(entry, options) {
		const value = entry?.value ?? "";
		if (value.length === 0) return {
			value: "",
			extra: null
		};
		return options.includes(value) ? {
			value,
			extra: null
		} : {
			value,
			extra: value
		};
	}
	//#endregion
	//#region src/client/constants.ts
	const NOT_ENABLED_WORD = "panel.not-enabled";
	//#endregion
	//#region src/client/pane-boundary.tsx
	var PaneBoundary = class extends import_react.Component {
		state = { crashed: false };
		static getDerivedStateFromError() {
			return { crashed: true };
		}
		componentDidCatch(error, info) {
			const message = error instanceof Error ? error.message : String(error);
			console.error(`dsh-superworker: the pane ${this.props.pane} did not draw：${message}`, info.componentStack ?? "");
		}
		componentDidUpdate(previous) {
			if (this.state.crashed && !previous.active && this.props.active) this.setState({ crashed: false });
		}
		render() {
			if (this.state.crashed) return import_react.createElement("div", { className: "superworker-none" }, import_react.createElement("p", null, this.props.said));
			return this.props.children;
		}
	};
	//#endregion
	//#region src/client/widgets.tsx
	function paneWord(t, id) {
		const key = VIEW_WORDS[id];
		return key === void 0 ? id : t(key);
	}
	function PaneFrame(props) {
		const t = useT();
		return import_react.createElement("section", {
			className: `superworker-pane${props.className === void 0 ? "" : ` ${props.className}`}`,
			id: `pane-${props.id}`,
			role: "tabpanel",
			"aria-label": props.ariaLabel ?? paneWord(t, props.id),
			"data-fill": props.fill === true ? "" : void 0,
			hidden: !props.active
		}, props.noNodes ? import_react.createElement("p", { className: "superworker-innone" }, t(NOT_ENABLED_WORD)) : import_react.createElement(PaneBoundary, {
			pane: props.id,
			active: props.active,
			said: t("panel.crashed")
		}, props.children));
	}
	function useCornerForm(options) {
		const [busy, setBusy] = import_react.useState(false);
		return {
			busy,
			submit: import_react.useCallback(() => {
				if (busy) return;
				if (!options.filled) {
					options.focus();
					return;
				}
				setBusy(true);
				options.send().then((accepted) => {
					setBusy(false);
					if (!accepted) return;
					options.clear();
					options.close();
				});
			}, [
				busy,
				options.filled,
				options.focus,
				options.send,
				options.clear,
				options.close
			])
		};
	}
	function useRowPress(options) {
		if (!options.admitted) return {};
		return {
			role: "button",
			tabIndex: 0,
			...options.label === void 0 ? {} : { "aria-label": options.label },
			onClick: options.press,
			onKeyDown: (event) => {
				if (event.target !== event.currentTarget) return;
				if (event.key !== "Enter" && event.key !== " ") return;
				event.preventDefault();
				options.press();
			}
		};
	}
	function CellRow(props) {
		return import_react.createElement("div", {
			className: `superworker-row${props.extra ?? ""}`,
			"data-id": props.id,
			title: props.title.length === 0 ? void 0 : props.title,
			...props.press
		}, props.mark, import_react.createElement("span", {
			className: "superworker-rowtitle",
			title: props.hover
		}, props.name), import_react.createElement("span", { className: "superworker-rowfigs" }, props.children));
	}
	function FoldSection(props) {
		const head = import_react.createElement("button", {
			type: "button",
			className: "superworker-rowhead",
			"aria-expanded": !props.folded,
			onClick: props.onToggle
		}, import_react.createElement("span", { className: "superworker-rowhead-key" }, props.title), props.figs === void 0 || props.figs === null ? null : import_react.createElement("span", { className: "superworker-rowhead-figs" }, props.figs));
		return import_react.createElement("section", { className: `superworker-sec${props.folded ? " is-folded" : ""}` }, props.aside === void 0 || props.aside === null ? head : import_react.createElement("div", { className: "superworker-rowhead-bar" }, head, props.aside), props.children);
	}
	function Grip(props) {
		const { value, clamp, onChange } = props;
		const from = import_react.useRef(0);
		const base = import_react.useRef(value);
		return import_react.createElement("div", {
			className: props.className ?? "superworker-grip",
			id: props.id,
			ref: props.gripRef,
			role: "separator",
			"aria-orientation": "vertical",
			tabIndex: 0,
			"aria-label": props.label,
			"aria-valuenow": value,
			"aria-valuemin": props.min,
			"aria-valuemax": props.max,
			onPointerDown: (event) => {
				from.current = event.clientX;
				base.current = value;
				try {
					event.currentTarget.setPointerCapture(event.pointerId);
				} catch (error) {
					from.current = event.clientX;
				}
				props.onDragging?.(true);
			},
			onPointerMove: (event) => {
				if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
				const moved = clamp(base.current + (props.dragGain ?? 1) * (event.clientX - from.current));
				if (moved !== value) onChange(moved);
			},
			onPointerUp: (event) => {
				if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
				props.onDragging?.(false);
				props.onCommit?.(value);
			},
			onPointerCancel: () => props.onDragging?.(false),
			onDoubleClick: () => {
				if (props.resetTo === void 0) return;
				onChange(props.resetTo);
				props.onCommit?.(props.resetTo);
			},
			onKeyDown: (event) => {
				if (event.key === "Home") {
					event.preventDefault();
					onChange(clamp(props.min));
					return;
				}
				if (event.key === "End") {
					event.preventDefault();
					onChange(clamp(props.max));
					return;
				}
				if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
				event.preventDefault();
				const pace = event.shiftKey ? props.bigStep ?? props.step * 2 : props.step;
				const toward = event.key === "ArrowRight" ? 1 : -1;
				onChange(clamp(value + (props.keyGain ?? 1) * pace * toward));
			}
		});
	}
	function Pill(props) {
		return import_react.createElement("span", {
			className: "superworker-pill",
			title: props.label
		}, import_react.createElement("i", { className: `superworker-cell${props.cls.length === 0 ? "" : ` ${props.cls}`}` }), import_react.createElement("b", { className: "superworker-num" }, `× ${String(props.n)}`));
	}
	function ModalShell(props) {
		const t = useT();
		const { onClose } = props;
		const panel = import_react.useRef(null);
		import_react.useEffect(() => {
			const onKey = (event) => {
				if (event.key === "Escape") onClose();
			};
			panel.current?.focus();
			document.addEventListener("keydown", onKey);
			return () => document.removeEventListener("keydown", onKey);
		}, [onClose]);
		return import_react.createElement("div", {
			className: "superworker-modal",
			onClick: (event) => {
				if (event.target === event.currentTarget) onClose();
			}
		}, import_react.createElement("div", {
			className: `superworker-modal-panel${props.panelClassName === void 0 ? "" : ` ${props.panelClassName}`}`,
			role: "dialog",
			"aria-modal": "true",
			"aria-labelledby": props.labelId,
			ref: panel,
			tabIndex: -1
		}, props.hideHead === true ? null : import_react.createElement("div", { className: "superworker-modal-head" }, import_react.createElement("span", {
			className: "superworker-modal-name",
			id: props.labelId,
			title: props.nameTitle
		}, props.name), props.hideClose === true ? null : import_react.createElement("button", {
			type: "button",
			className: "superworker-mini",
			onClick: onClose
		}, t("common.close"))), props.children));
	}
	function CommitNumberInput(props) {
		const t = useT();
		const resting = props.unset ? "" : props.held;
		const [text, setText] = import_react.useState(resting);
		import_react.useEffect(() => {
			setText(resting);
		}, [resting, props.revision]);
		const commit = () => {
			if (props.onCommit(text.trim())) return;
			setText(resting);
		};
		const box = import_react.createElement("input", {
			className: props.stepper === true && props.type !== "text" ? `superworker-numword${props.unset ? " is-unset" : ""}` : `superworker-numin${props.unset ? " is-unset" : ""}${props.className === void 0 ? "" : ` ${props.className}`}`,
			type: props.type ?? "number",
			min: props.type === "text" ? void 0 : props.min ?? 1,
			spellCheck: props.spellCheck,
			"aria-label": props.label,
			"aria-describedby": props.describedBy,
			placeholder: props.unset ? props.placeholder ?? t("common.unset") : "",
			value: text,
			title: props.title,
			onChange: (event) => setText(event.target.value),
			onBlur: commit,
			onKeyDown: (event) => {
				if (event.key !== "Enter") return;
				event.preventDefault();
				commit();
			}
		});
		if (props.stepper !== true || props.type === "text") return box;
		const floor = props.min ?? 1;
		const stepBy = (delta) => {
			const typed = text.trim();
			const from = typed.length > 0 && Number.isFinite(Number(typed)) ? Number(typed) : floor - 1;
			const next = String(Math.max(floor, from + delta));
			setText(next);
			if (!props.onCommit(next)) setText(resting);
		};
		const hand = (delta) => import_react.createElement("button", {
			type: "button",
			tabIndex: -1,
			"aria-label": t(delta === 1 ? "common.step-up" : "common.step-down"),
			onMouseDown: (event) => event.preventDefault(),
			onClick: () => stepBy(delta)
		}, import_react.createElement("svg", {
			width: "9",
			height: "9",
			viewBox: "0 0 9 9",
			"aria-hidden": "true"
		}, delta === 1 ? import_react.createElement("path", {
			d: "M4.5 1v7M1 4.5h7",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.2",
			strokeLinecap: "round"
		}) : import_react.createElement("path", {
			d: "M1 4.5h7",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.2",
			strokeLinecap: "round"
		})));
		return import_react.createElement("span", { className: "superworker-numstep" }, hand(-1), box, hand(1));
	}
	function CountModeInput(props) {
		const t = useT();
		const boxFloor = Math.max(props.floor, 1);
		const numeric = props.held.length > 0 && Number.isFinite(Number(props.held));
		const pass = props.floor === 0 && numeric && Number(props.held) === 0;
		const mode = props.held === "unlimited" ? "unlimited" : pass ? "pass" : props.lineInherit === true && props.held === "" ? "inherit" : "fixed";
		return import_react.createElement("span", { className: "superworker-countmode" }, import_react.createElement("span", { className: props.pickClass ?? "superworker-pick" }, import_react.createElement("select", {
			"aria-label": props.label,
			"aria-describedby": props.describedBy,
			value: mode,
			onChange: (event) => {
				const next = event.target.value;
				if (next === mode) return;
				if (next === "inherit") return props.write(null);
				if (next === "pass") return props.write("0");
				if (next === "unlimited") return props.write(UNLIMITED_VALUE);
				props.write(numeric && Number(props.held) >= boxFloor ? String(Number(props.held)) : String(boxFloor));
			}
		}, props.lineInherit === true ? import_react.createElement("option", { value: "inherit" }, t("config.threshold.inherit")) : null, props.floor === 0 ? import_react.createElement("option", { value: "pass" }, t("config.count.pass")) : null, import_react.createElement("option", { value: "fixed" }, props.fixedWord), import_react.createElement("option", { value: "unlimited" }, t("config.unlimited")))), import_react.createElement("fieldset", {
			className: "superworker-countmode-num",
			disabled: mode !== "fixed"
		}, import_react.createElement(CommitNumberInput, {
			held: props.held,
			unset: !numeric,
			min: boxFloor,
			stepper: true,
			placeholder: "",
			label: props.label,
			describedBy: props.describedBy,
			...props.revision === void 0 ? {} : { revision: props.revision },
			onCommit: (typed) => {
				if (typed.length === 0) {
					const value = String(boxFloor);
					if (value === props.held) return false;
					props.write(value);
					return true;
				}
				if (!/^\d+$/u.test(typed)) return false;
				const whole = Number(typed);
				if (!Number.isSafeInteger(whole) || whole < boxFloor) return false;
				const value = String(whole);
				if (value === props.held) return true;
				props.write(value);
				return true;
			}
		})));
	}
	function LensControl(props) {
		const pill = import_react.useRef(null);
		const fixed = props.anchor === "fixed";
		const [stand, setStand] = import_react.useState(null);
		import_react.useLayoutEffect(() => {
			if (!props.open || !fixed) {
				setStand(null);
				return;
			}
			const el = pill.current;
			if (el === null) return;
			const r = el.getBoundingClientRect();
			setStand({
				top: r.bottom + 6,
				left: r.left
			});
		}, [props.open, fixed]);
		import_react.useEffect(() => {
			if (!props.open) return void 0;
			const inside = (event) => {
				const element = event.target;
				return element !== null && typeof element.closest === "function" && element.closest(".superworker-lens") !== null;
			};
			const away = (event) => {
				if (!inside(event)) props.onToggle();
			};
			const onKey = (event) => {
				if (event.key === "Escape") props.onToggle();
			};
			const moved = fixed ? (event) => {
				if (!inside(event)) props.onToggle();
			} : void 0;
			document.addEventListener("pointerdown", away);
			document.addEventListener("keydown", onKey);
			if (moved !== void 0) {
				document.addEventListener("scroll", moved, true);
				window.addEventListener("resize", moved);
			}
			return () => {
				document.removeEventListener("pointerdown", away);
				document.removeEventListener("keydown", onKey);
				if (moved !== void 0) {
					document.removeEventListener("scroll", moved, true);
					window.removeEventListener("resize", moved);
				}
			};
		}, [
			props.open,
			props.onToggle,
			fixed
		]);
		let held = null;
		return import_react.createElement("div", { className: "superworker-lens" }, import_react.createElement("button", {
			type: "button",
			className: "superworker-lens-pill",
			id: props.id,
			ref: pill,
			title: props.hover,
			"aria-expanded": props.open,
			"aria-label": props.pillAria,
			onClick: props.onToggle
		}, import_react.createElement("svg", {
			className: "superworker-lens-caret",
			viewBox: "0 0 10 10",
			"aria-hidden": "true"
		}, import_react.createElement("path", { d: "M2.2 3.6 5 6.4l2.8-2.8" })), import_react.createElement("span", { className: "superworker-lens-label" }, props.label), props.onClear === void 0 ? null : import_react.createElement("span", {
			className: "superworker-lens-clear",
			title: props.clearTitle,
			onClick: (event) => {
				event.stopPropagation();
				props.onClear?.();
			}
		}, import_react.createElement("svg", {
			viewBox: "0 0 10 10",
			"aria-hidden": "true"
		}, import_react.createElement("path", { d: "M2.6 2.6l4.8 4.8M7.4 2.6 2.6 7.4" })))), props.open ? import_react.createElement("div", {
			className: "superworker-lens-pop",
			role: "region",
			"aria-label": props.popAria,
			style: fixed && stand !== null ? {
				position: "fixed",
				top: stand.top,
				left: stand.left
			} : void 0
		}, props.head, props.rows.length === 0 ? null : import_react.createElement(import_react.Fragment, null, props.head === void 0 ? null : import_react.createElement("div", { className: "superworker-lens-sep" }), import_react.createElement("div", { className: "superworker-lens-list" }, props.rows.map((row, at) => {
			const fresh = row.group ?? null;
			const leads = fresh !== null && fresh !== held;
			held = fresh;
			return import_react.createElement(import_react.Fragment, { key: row.id }, leads && at > 0 ? import_react.createElement("div", { className: "superworker-lens-sep" }) : null, leads ? import_react.createElement("div", { className: "superworker-lens-group" }, fresh) : null, import_react.createElement("button", {
				type: "button",
				className: "superworker-lens-item",
				"data-cycle": row.id,
				title: row.hover,
				"aria-pressed": props.picked === row.id,
				onClick: () => props.onPick(row.id)
			}, import_react.createElement("span", { className: "superworker-lens-name" }, row.mark ? import_react.createElement(BucketMark, {
				bucket: "run",
				title: props.markTitle
			}) : null, import_react.createElement("span", { className: "superworker-lens-title" }, row.name)), row.trailing === void 0 ? null : import_react.createElement("b", { className: "superworker-num" }, row.trailing)));
		})))) : null);
	}
	//#endregion
	//#region src/client/brief.ts
	const DONE_WORDS = {
		read: "brief.done.read",
		readImage: "brief.done.readImage",
		search: "brief.done.search",
		write: "brief.done.write",
		edit: "brief.done.edit",
		commands: "brief.done.commands",
		code: "brief.done.code",
		webSearch: "brief.done.webSearch",
		webFetch: "brief.done.webFetch",
		subagents: "brief.done.subagents",
		plan: "brief.done.plan",
		questions: "brief.done.questions",
		tools: "brief.done.tools"
	};
	const RUN_WORDS = {
		thinking: "brief.run.thinking",
		read: "brief.run.read",
		readImage: "brief.run.readImage",
		search: "brief.run.search",
		write: "brief.run.write",
		edit: "brief.run.edit",
		commands: "brief.run.commands",
		code: "brief.run.code",
		webSearch: "brief.run.webSearch",
		webFetch: "brief.run.webFetch",
		subagents: "brief.run.subagents",
		plan: "brief.run.plan",
		questions: "brief.run.questions",
		tools: "brief.run.tools"
	};
	function briefLineOf(t, row) {
		if (row.kind === "reply") return row.text;
		if (row.open) return t(RUN_WORDS[row.now ?? "thinking"]);
		return joinedTitle(t, row.categories);
	}
	function joinedTitle(t, categories) {
		const labels = categories.slice(0, 3).map((kind) => t(DONE_WORDS[kind]));
		const first = labels[0];
		if (first === void 0) return t("brief.done.thinking");
		const continuation = (label) => label.charAt(0).toLowerCase() + label.slice(1);
		const second = labels[1];
		if (second === void 0) return first;
		if (labels.length === 2) {
			const prefix = t("brief.step.shared");
			return t("brief.step.joinTwo", {
				first,
				second: continuation(prefix !== "" && first.startsWith(prefix) && second.startsWith(prefix) ? second.slice(prefix.length) : second)
			});
		}
		const title = [first, ...labels.slice(1).map(continuation)].join(t("brief.step.comma"));
		return categories.length > 3 ? t("brief.step.more", { title }) : title;
	}
	//#endregion
	//#region src/client/overview-mode.tsx
	const DRAW_WORDS = {
		full: "overview.draw.full",
		brief: "overview.draw.brief"
	};
	function OverviewModeControl(props) {
		const t = useT();
		return import_react.createElement("div", { className: "superworker-omode" }, import_react.createElement("div", {
			className: "superworker-seg",
			role: "group",
			"aria-label": t("overview.draw.aria")
		}, OVERVIEW_MODES.map((mode) => import_react.createElement("button", {
			key: mode,
			type: "button",
			className: "superworker-segbtn",
			id: `overview-draw-${mode}`,
			"aria-pressed": props.mode === mode,
			onClick: () => props.onMode(mode)
		}, t(DRAW_WORDS[mode])))));
	}
	//#endregion
	//#region src/client/overview.tsx
	const LEAVE_SPAN_MS = 380;
	const SETTLE_SPAN_MS = 200;
	const ENTER_SPAN_MS = 260;
	const FRESH_SPAN_MS = 240;
	const GROW_SPAN_MS = 360;
	const OPENING_MAX_MS = 3e3;
	const OPENING_PAD_MS = 40;
	const STAGE_MARK = "stage";
	const HAND_MARK = "hand";
	const SETTLE_MARK = "settle";
	const PAST_MARK = "past";
	const NO_STAGE = {
		width: 0,
		height: 0
	};
	const NO_BRIEF = new Map();
	const ROW_WORDS = {
		input: "overview.row.input",
		think: "overview.row.think",
		read: "overview.row.read",
		write: "overview.row.write",
		run: "overview.row.run",
		output: "overview.row.output",
		dispatch: "overview.row.dispatch",
		fail: "overview.row.fail",
		tool: "overview.row.tool"
	};
	const WEIGHT_WORDS = {
		light: "overview.weight.light",
		standard: "overview.weight.standard"
	};
	function modeWordOf(mode) {
		if (mode === "checkpoint") return "gate.checkpoint";
		if (mode === "manual") return "gate.manual";
		return "overview.mode.auto";
	}
	function readingsOf(t, window) {
		if (window.weight === null || window.mode === null) return null;
		const said = window.insertedBy !== void 0 ? sourceWord(t, window.insertedBy) : t(modeWordOf(window.mode));
		const line = `${t(WEIGHT_WORDS[window.weight])} · ${said}`;
		return window.waiting === true && window.mode !== "manual" && window.mode !== "checkpoint" ? `${line} · ${t("state.shelved")}` : line;
	}
	function faultWordOf(ending) {
		if (ending === void 0 || ending.kind === "completed") return "overview.fault.before";
		if (ending.kind === "aborted") {
			if (ending.cause === "user") return "overview.fault.user";
			if (ending.cause === "disposed") return "overview.fault.disposed";
			return "overview.fault.other";
		}
		if (ending.kind === "interrupted") return "overview.fault.interrupted";
		if (ending.kind === "error") return "overview.fault.error";
		return "overview.fault.other";
	}
	function KindMark(props) {
		switch (props.kind) {
			case "input": return import_react.createElement("svg", {
				viewBox: "0 0 12 12",
				width: "12",
				height: "12",
				"aria-hidden": "true"
			}, import_react.createElement("path", {
				d: "M3.2 3.4 5.9 6 3.2 8.6",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1",
				strokeLinecap: "round",
				strokeLinejoin: "round"
			}), import_react.createElement("path", {
				d: "M6.8 8.6h2.2",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1",
				strokeLinecap: "round"
			}));
			case "think": return import_react.createElement("svg", {
				viewBox: "0 0 12 12",
				width: "12",
				height: "12",
				"aria-hidden": "true"
			}, import_react.createElement("circle", {
				cx: "6",
				cy: "6",
				r: "3.6",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1"
			}), import_react.createElement("circle", {
				cx: "6",
				cy: "6",
				r: "1",
				fill: "currentColor"
			}));
			case "read": return import_react.createElement("svg", {
				viewBox: "0 0 12 12",
				width: "12",
				height: "12",
				"aria-hidden": "true"
			}, import_react.createElement("path", {
				d: "M2.4 4.4h7.2M2.4 7.6h4.8",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1",
				strokeLinecap: "round"
			}));
			case "write": return import_react.createElement("svg", {
				viewBox: "0 0 12 12",
				width: "12",
				height: "12",
				"aria-hidden": "true"
			}, import_react.createElement("rect", {
				x: "2.6",
				y: "2.6",
				width: "6.8",
				height: "6.8",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1"
			}), import_react.createElement("path", {
				d: "M5.2 6.8 9.8 2.2",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1",
				strokeLinecap: "round"
			}));
			case "run": return import_react.createElement("svg", {
				viewBox: "0 0 12 12",
				width: "12",
				height: "12",
				"aria-hidden": "true"
			}, import_react.createElement("path", {
				d: "M3.9 3.1 8.7 6 3.9 8.9Z",
				fill: "currentColor",
				stroke: "currentColor",
				strokeWidth: "1",
				strokeLinejoin: "round"
			}));
			case "output": return import_react.createElement("svg", {
				viewBox: "0 0 12 12",
				width: "12",
				height: "12",
				"aria-hidden": "true"
			}, import_react.createElement("path", {
				d: "M2.6 7v2.4h6.8V7",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1",
				strokeLinecap: "round",
				strokeLinejoin: "round"
			}), import_react.createElement("path", {
				d: "M6 2.4v3.8M4.4 4.6 6 6.2l1.6-1.6",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1",
				strokeLinecap: "round",
				strokeLinejoin: "round"
			}));
			case "dispatch": return import_react.createElement("svg", {
				viewBox: "0 0 12 12",
				width: "12",
				height: "12",
				"aria-hidden": "true"
			}, import_react.createElement("path", {
				d: "M4.3 6 8 3.4M4.3 6 8 8.6",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1",
				strokeLinecap: "round"
			}), import_react.createElement("circle", {
				cx: "3",
				cy: "6",
				r: "1.3",
				fill: "currentColor"
			}), import_react.createElement("circle", {
				cx: "9.2",
				cy: "3.4",
				r: "1.3",
				fill: "currentColor"
			}), import_react.createElement("circle", {
				cx: "9.2",
				cy: "8.6",
				r: "1.3",
				fill: "currentColor"
			}));
			case "fail": return import_react.createElement(FaultGlyph, {
				stroke: 1,
				size: 12
			});
			case "tool": return import_react.createElement("svg", {
				viewBox: "0 0 12 12",
				width: "12",
				height: "12",
				"aria-hidden": "true"
			}, import_react.createElement("path", {
				d: "M6 2.2 9.8 6 6 9.8 2.2 6Z",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1",
				strokeLinejoin: "round"
			}));
		}
	}
	function StepMark() {
		return import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "12",
			height: "12",
			"aria-hidden": "true"
		}, import_react.createElement("circle", {
			cx: "6",
			cy: "6",
			r: "3.6",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1"
		}));
	}
	function Feed(props) {
		const brief = props.brief;
		const count = brief === null ? props.window.rows.length : brief.length;
		return import_react.createElement("div", {
			className: `superworker-ofeed${count > props.room ? " is-fade" : ""}${props.veiled ? " is-veiled" : ""}`,
			style: {
				left: 24,
				right: 20,
				top: props.head,
				bottom: props.foot
			}
		}, brief === null ? import_react.createElement(FullRows, {
			window: props.window,
			fresh: props.fresh
		}) : import_react.createElement(BriefRows, {
			rows: brief,
			fresh: props.fresh
		}));
	}
	function FullRows(props) {
		const t = useT();
		const rows = props.window.rows;
		const seen = new Set();
		const keyed = rows.map((row, index) => {
			let key = row.live === true ? `live:${row.kind}` : row.at === void 0 ? `row:${index}` : `${row.at}:${row.kind}:${row.callId ?? ""}`;
			while (seen.has(key)) key = `${key}+`;
			seen.add(key);
			return {
				row,
				key,
				last: index === rows.length - 1
			};
		});
		return import_react.createElement(import_react.Fragment, null, keyed.map(({ row, key, last }) => import_react.createElement("div", {
			key,
			className: `superworker-orow is-${row.kind}${row.live === true ? " is-live" : ""}${last && props.fresh ? " is-fresh" : ""}`
		}, import_react.createElement(KindMark, { kind: row.kind }), import_react.createElement("span", { className: `superworker-orow-t${row.live === true ? " is-live" : ""}` }, row.live === true ? import_react.createElement(import_react.Fragment, null, import_react.createElement("span", { className: "superworker-orow-w" }, `${t(ROW_WORDS[row.kind])} · `), import_react.createElement("span", { className: "superworker-orow-cut" }, import_react.createElement("span", { className: "superworker-orow-live" }, row.text))) : `${t(ROW_WORDS[row.kind])} · ${row.text}`))));
	}
	function BriefRows(props) {
		const t = useT();
		return import_react.createElement(import_react.Fragment, null, props.rows.map((row, index) => import_react.createElement("div", {
			key: row.key,
			className: `superworker-orow is-${row.kind}${index === props.rows.length - 1 && props.fresh ? " is-fresh" : ""}`
		}, row.kind === "step" ? import_react.createElement(StepMark, null) : null, import_react.createElement("span", { className: "superworker-orow-t" }, briefLineOf(t, row)))));
	}
	function spanOf(pane, now, still) {
		if (still || pane.settled === true) return pane.elapsedSeconds;
		return secondsBetween(pane.startedAt, new Date(now));
	}
	function WindowPane(props) {
		const t = useT();
		const { box, window: pane } = props;
		const reads = props.verdict !== false;
		const readings = readingsOf(t, pane);
		const head = props.main ? 96 : 32;
		const foot = props.main ? 20 : 12;
		const target = props.go === null ? null : props.go.targetOf(pane.id);
		const pressable = useRowPress({
			admitted: target !== null,
			label: pane.title ?? t("overview.window.aria"),
			press: () => {
				if (target !== null) props.go?.open(target);
			}
		});
		const atGate = reads && pane.waiting === true;
		const handed = reads && props.main && !atGate && pane.delivered === true;
		const broken = reads && !atGate && !handed && pane.alert === true;
		const veiled = atGate || handed || broken;
		const mark = handed || atGate ? layoutMark({
			width: box.width,
			height: box.height,
			head,
			foot,
			size: 44,
			stroke: MARK_CHECK_STROKE
		}) : void 0;
		const fault = broken ? layoutFault({
			width: box.width,
			height: box.height,
			head,
			foot
		}) : void 0;
		const moving = !atGate && pane.settled !== true;
		const ring = !props.main && moving ? layoutRing({ width: box.width }) : void 0;
		const born = props.born;
		const cls = [
			"superworker-opane",
			props.main ? "is-main" : "is-child",
			props.leave ? "is-leave" : "",
			born === void 0 ? "" : "is-born",
			props.grow ? "is-grow" : "",
			atGate ? "is-wait" : "",
			broken ? "is-broken" : "",
			handed ? "is-done" : "",
			moving ? "is-run" : "",
			target === null ? "" : "is-go"
		].filter((one) => one.length > 0).join(" ");
		return import_react.createElement("section", {
			className: cls,
			"data-window": pane.id,
			style: {
				left: box.left,
				top: box.top,
				width: box.width,
				height: box.height,
				"--superworker-pane-w": `${box.width}px`,
				"--superworker-pane-h": `${box.height}px`,
				"--superworker-pane-fold": `${head + foot + 2}px`,
				...born === void 0 ? {} : {
					"--superworker-born-x": `${born.dx}px`,
					"--superworker-born-y": `${born.dy}px`,
					"--superworker-born-s": `${born.s}`
				}
			},
			...pressable
		}, props.main ? import_react.createElement("div", { className: "superworker-oplate" }, import_react.createElement("p", { className: "superworker-oplate-t" }, import_react.createElement("span", { className: "superworker-oplate-n" }, pane.title ?? ""), import_react.createElement("span", { className: "superworker-ocorner" }, import_react.createElement("span", { className: "superworker-num" }, elapsedOf(t, spanOf(pane, props.now, props.verdict === false))))), readings === null ? null : import_react.createElement("p", { className: "superworker-oplate-m" }, import_react.createElement("span", null, readings)), moving ? import_react.createElement("i", {
			className: "superworker-oring",
			"aria-hidden": "true",
			style: {
				width: 10,
				height: 10
			}
		}) : null) : import_react.createElement("div", {
			className: "superworker-ohead",
			style: { right: 36 }
		}, import_react.createElement("span", { className: "superworker-ohead-t" }, pane.title ?? ""), readings === null ? null : import_react.createElement("span", { className: "superworker-ohead-r" }, readings), import_react.createElement("span", { className: "superworker-num" }, elapsedOf(t, spanOf(pane, props.now, props.verdict === false)))), import_react.createElement(Feed, {
			window: pane,
			brief: props.brief,
			room: box.rowsRoom,
			fresh: props.fresh,
			veiled,
			head,
			foot
		}), mark === void 0 ? null : import_react.createElement("span", {
			className: `superworker-omark${handed ? "" : " is-gate"}`,
			"aria-hidden": "true",
			style: {
				left: mark.left,
				top: mark.top,
				width: mark.size,
				height: mark.size,
				"--superworker-seal-scrim": `108px`
			}
		}, handed ? import_react.createElement(CheckGlyph, { stroke: mark.stroke }) : import_react.createElement(PauseGlyph, { stroke: mark.stroke })), fault === void 0 ? null : import_react.createElement("span", {
			className: "superworker-ofault",
			style: {
				left: fault.left,
				top: fault.top,
				width: fault.width,
				height: fault.height
			}
		}, import_react.createElement("span", { className: "superworker-ofault-n" }, import_react.createElement(FaultGlyph, {
			stroke: 1,
			size: 16
		}), import_react.createElement("span", null, t(faultWordOf(pane.ending))))), ring === void 0 ? null : import_react.createElement("i", {
			className: "superworker-oring",
			"aria-hidden": "true",
			style: {
				left: ring.left,
				top: ring.top,
				width: ring.size,
				height: ring.size
			}
		}));
	}
	function sameCastRow(one, other) {
		return one.id === other.id && one.rows === other.rows;
	}
	function OverviewPane(props) {
		const { reading } = props;
		const bodyRef = import_react.useRef(null);
		const [stage, setStage] = import_react.useState(NO_STAGE);
		const heldStage = import_react.useRef(NO_STAGE);
		const measure = import_react.useCallback(() => {
			const el = bodyRef.current;
			if (el === null) return;
			const width = el.clientWidth;
			const height = el.clientHeight;
			if (heldStage.current.width === width && heldStage.current.height === height) return;
			heldStage.current = {
				width,
				height
			};
			setStage(heldStage.current);
		}, []);
		import_react.useLayoutEffect(measure);
		import_react.useEffect(() => {
			const el = bodyRef.current;
			if (el === null || typeof ResizeObserver === "undefined") return void 0;
			const observer = new ResizeObserver(measure);
			observer.observe(el);
			return () => observer.disconnect();
		}, [measure]);
		const measured = stage.width > 0 && stage.height > 0;
		const [stageArrived, setStageArrived] = import_react.useState(false);
		const arrivalNow = measured && !stageArrived;
		const marks = useTimedMarks();
		const stageEntered = marks.held.has(STAGE_MARK);
		import_react.useLayoutEffect(() => {
			if (!measured) {
				if (stageArrived) setStageArrived(false);
				return;
			}
			if (!arrivalNow) return void 0;
			setStageArrived(true);
			marks.hold([STAGE_MARK], ENTER_SPAN_MS);
		}, [
			arrivalNow,
			measured,
			stageArrived
		]);
		const brief = import_react.useMemo(() => {
			if (props.mode !== "brief") return NO_BRIEF;
			const out = new Map();
			for (const one of [reading.main, ...reading.children]) {
				if (one === null) continue;
				out.set(one.id, briefRowsOf({
					rows: one.rows,
					running: one.settled !== true
				}));
			}
			return out;
		}, [reading, props.mode]);
		const drawn = import_react.useMemo(() => {
			const out = new Map();
			for (const one of [reading.main, ...reading.children]) {
				if (one === null) continue;
				out.set(one.id, props.mode === "brief" ? brief.get(one.id)?.length ?? one.rows.length : one.rows.length);
			}
			return out;
		}, [
			reading,
			brief,
			props.mode
		]);
		const linesOf = import_react.useCallback((window) => {
			if (props.mode !== "brief") return null;
			return brief.get(window.id) ?? briefRowsOf({
				rows: window.rows,
				running: window.settled !== true
			});
		}, [props.mode, brief]);
		const mainRows = reading.main === null ? 0 : drawn.get(reading.main.id) ?? reading.main.rows.length;
		const currentIds = import_react.useMemo(() => new Set([reading.main?.id, ...reading.children.map((one) => one.id)].filter((one) => one !== void 0)), [reading]);
		const mainId = reading.main?.id;
		const arrivedOnce = import_react.useRef(new Set());
		const [heldIds, setHeldIds] = import_react.useState(() => currentIds);
		const [heldMain, setHeldMain] = import_react.useState(() => mainId);
		const [heldRows, setHeldRows] = import_react.useState(() => new Map());
		const leaving = useTimedMarks((id) => {
			arrivedOnce.current.delete(id);
			setHeldRows((stood) => withoutKey(stood, id));
			marks.hold([SETTLE_MARK], SETTLE_SPAN_MS);
		});
		const [flying, setFlying] = import_react.useState(() => new Map());
		const joined = useTimedMarks((id) => {
			setFlying((stood) => withoutKey(stood, id));
		});
		const [castOrder, setCastOrder] = import_react.useState([]);
		const castBefore = castOrder;
		const mainBefore = heldMain;
		const boxesRef = import_react.useRef(new Map());
		const windowsRef = import_react.useRef(new Map());
		const swappedMain = heldMain !== mainId;
		const pastWindow = mainBefore === void 0 ? void 0 : windowsRef.current.get(mainBefore);
		const handedOn = swappedMain && reading.mainFrom === "line" && pastWindow?.settled === true;
		const [past, setPast] = import_react.useState([]);
		const pastMarks = useTimedMarks(() => {
			setPast([]);
		});
		const handEntered = marks.held.has(HAND_MARK);
		import_react.useLayoutEffect(() => {
			if (!handedOn) return void 0;
			const out = [];
			const remember = (id, main) => {
				const window = windowsRef.current.get(id);
				const box = boxesRef.current.get(id);
				if (window !== void 0 && box !== void 0) out.push({
					id,
					window,
					box,
					main
				});
			};
			if (mainBefore !== void 0) remember(mainBefore, true);
			for (const { id } of castBefore) if (id !== mainBefore) remember(id, false);
			setPast(out);
			pastMarks.hold([PAST_MARK], LEAVE_SPAN_MS);
			marks.hold([HAND_MARK], ENTER_SPAN_MS);
		}, [handedOn]);
		const appearing = arrivalNow || stageEntered || handEntered || handedOn;
		const gone = import_react.useMemo(() => swappedMain ? [] : [...heldIds].filter((id) => !currentIds.has(id)), [
			swappedMain,
			heldIds,
			currentIds
		]);
		const leavingIds = import_react.useMemo(() => {
			const out = [...leaving.held];
			for (const id of gone) if (!out.includes(id)) out.push(id);
			return out;
		}, [leaving.held, gone]);
		const arrivedNow = import_react.useMemo(() => swappedMain ? [] : [...currentIds].filter((id) => !heldIds.has(id) && !arrivedOnce.current.has(id)), [
			swappedMain,
			currentIds,
			heldIds
		]);
		const cast = import_react.useMemo(() => {
			const live = reading.children.map((one) => ({
				id: one.id,
				rows: drawn.get(one.id) ?? one.rows.length
			}));
			const held = leavingIds.filter((id) => !live.some((one) => one.id === id));
			if (held.length === 0) return live;
			const out = [];
			for (const { id, rows } of castBefore) {
				const now = live.find((one) => one.id === id);
				if (now !== void 0) {
					out.push(now);
					continue;
				}
				if (!held.includes(id)) continue;
				out.push({
					id,
					rows
				});
			}
			for (const one of live) if (!out.some((kept) => kept.id === one.id)) out.push(one);
			for (const id of held) {
				if (out.some((kept) => kept.id === id)) continue;
				const rows = heldRows.get(id);
				if (rows !== void 0) out.push({
					id,
					rows
				});
			}
			return out;
		}, [
			reading,
			leavingIds,
			castBefore,
			heldRows,
			drawn
		]);
		import_react.useLayoutEffect(() => {
			const landed = new Map();
			for (const id of heldIds) {
				if (currentIds.has(id)) continue;
				const window = windowsRef.current.get(id);
				if (window !== void 0) landed.set(id, props.mode === "brief" ? briefRowsOf({
					rows: window.rows,
					running: window.settled !== true
				}).length : window.rows.length);
			}
			if (landed.size === 0) return;
			setHeldRows((stood) => {
				let changed = false;
				const next = new Map(stood);
				for (const [id, rows] of landed) {
					if (next.get(id) === rows) continue;
					next.set(id, rows);
					changed = true;
				}
				return changed ? next : stood;
			});
		}, [
			currentIds,
			heldIds,
			props.mode
		]);
		import_react.useLayoutEffect(() => {
			if (leavingIds.length !== 0) return;
			const next = cast.map((one) => ({
				id: one.id,
				rows: one.rows
			}));
			setCastOrder((stood) => sameList(stood, next, sameCastRow) ? stood : next);
		}, [leavingIds, cast]);
		const childRows = import_react.useMemo(() => cast.map((one) => one.rows), [cast]);
		const legCount = reading.legs.length;
		const placement = import_react.useMemo(() => layoutOverview({
			stage,
			mainRows,
			childRows,
			legCount
		}), [
			stage,
			mainRows,
			childRows,
			legCount
		]);
		const boxOf = import_react.useCallback((id) => {
			const index = cast.findIndex((one) => one.id === id);
			return index < 0 ? void 0 : placement.children[index];
		}, [cast, placement]);
		const spill = import_react.useMemo(() => layoutSpill({
			children: placement.children,
			hiddenChildren: reading.hiddenChildren
		}), [placement, reading.hiddenChildren]);
		const settling = marks.held.has(SETTLE_MARK);
		const lastRowKeyRef = import_react.useRef(new Map());
		const freshMarks = useTimedMarks();
		import_react.useEffect(() => {
			const arrived = new Set();
			for (const one of [reading.main, ...reading.children]) {
				if (one === null) continue;
				const settled = one.rows.filter((row) => row.live !== true);
				const newest = settled[settled.length - 1];
				const key = newest === void 0 || newest.at === void 0 ? "" : `${newest.at}:${newest.kind}:${newest.callId ?? ""}`;
				const was = lastRowKeyRef.current.get(one.id);
				if (was !== void 0 && key !== "" && key !== was) arrived.add(one.id);
				if (key !== "") lastRowKeyRef.current.set(one.id, key);
			}
			if (arrived.size === 0) return;
			freshMarks.hold(arrived, FRESH_SPAN_MS);
		}, [reading]);
		const openings = import_react.useRef(new Map());
		const [opening, setOpening] = import_react.useState(() => new Set());
		const [openingBeat, setOpeningBeat] = import_react.useState(0);
		const openingMarks = useTimedMarks(() => setOpeningBeat((beat) => beat + 1));
		import_react.useLayoutEffect(() => {
			const rowsIn = new Map();
			if (reading.main !== null) rowsIn.set(reading.main.id, reading.main.rows.length);
			for (const one of reading.children) rowsIn.set(one.id, one.rows.length);
			const now = Date.now();
			const open = [];
			const deadlines = new Map();
			for (const id of currentIds) {
				let held = openings.current.get(id);
				if (held === void 0) {
					held = { at: now };
					openings.current.set(id, held);
				}
				if (held.rowsAt === void 0 && (rowsIn.get(id) ?? 0) > 0) held.rowsAt = now;
				if (held.rowsAt === void 0 ? now - held.at >= OPENING_MAX_MS : now - held.rowsAt >= GROW_SPAN_MS) continue;
				open.push(id);
				deadlines.set(id, (held.rowsAt === void 0 ? held.at + OPENING_MAX_MS : held.rowsAt + GROW_SPAN_MS) + OPENING_PAD_MS);
			}
			openingMarks.holdUntil(open, (id) => deadlines.get(id) ?? now);
			setOpening((stood) => sameList([...stood], open) ? stood : new Set(open));
		}, [
			reading,
			currentIds,
			openingBeat
		]);
		import_react.useEffect(() => {
			setHeldIds((stood) => sameList([...stood], [...currentIds]) ? stood : currentIds);
			const swappedNow = heldMain !== mainId;
			setHeldMain(mainId);
			if (swappedNow) {
				leaving.end();
				joined.end();
				arrivedOnce.current.clear();
				setFlying((stood) => stood.size === 0 ? stood : new Map());
				return;
			}
			if (arrivedNow.length > 0) {
				for (const id of arrivedNow) arrivedOnce.current.add(id);
				joined.hold(arrivedNow, ENTER_SPAN_MS);
			}
			leaving.shed(currentIds);
			const gone = [...heldIds].filter((id) => !currentIds.has(id));
			if (gone.length === 0) return;
			for (const id of gone) {
				openings.current.delete(id);
				lastRowKeyRef.current.delete(id);
			}
			setFlying((stood) => {
				const next = new Map(stood);
				let changed = false;
				for (const id of gone) if (next.delete(id)) changed = true;
				return changed ? next : stood;
			});
			joined.shed(gone);
			openingMarks.shed(gone);
			leaving.hold(gone, LEAVE_SPAN_MS);
		}, [currentIds, mainId]);
		const joining = arrivedNow.length > 0 || joined.held.size > 0;
		import_react.useLayoutEffect(() => {
			if (reading.main !== null) {
				boxesRef.current.set(reading.main.id, placement.main);
				windowsRef.current.set(reading.main.id, reading.main);
			}
			reading.children.forEach((one, i) => {
				const box = placement.children[i];
				if (box === void 0) return;
				boxesRef.current.set(one.id, box);
				windowsRef.current.set(one.id, one);
			});
		}, [reading, placement]);
		const links = import_react.useMemo(() => {
			const main = reading.main;
			if (main === null) return [];
			const out = [];
			const lines = props.mode === "brief" ? brief.get(main.id) ?? [] : null;
			const lineOf = (rowIndex) => lines === null ? rowIndex : lines.findIndex((one) => rowIndex >= one.from && rowIndex <= one.to);
			const tie = (id, window, box) => {
				if (window === void 0 || box === void 0) return;
				const callId = window.dispatchCallId;
				if (callId === void 0) return;
				const rowIndex = main.rows.findIndex((row) => row.callId === callId);
				if (rowIndex < 0) return;
				const line = lineOf(rowIndex);
				if (line < 0) return;
				const link = layoutLink({
					main: placement.main,
					child: box,
					rowIndex: line,
					rowCount: lines === null ? main.rows.length : lines.length,
					gap: box.left - (placement.main.left + placement.main.width)
				});
				if (link !== void 0) out.push({
					id,
					link
				});
			};
			reading.children.forEach((child) => {
				const box = boxOf(child.id);
				if (box !== void 0) tie(child.id, child, box);
			});
			for (const id of leavingIds) {
				if (currentIds.has(id)) continue;
				tie(id, windowsRef.current.get(id), boxOf(id) ?? boxesRef.current.get(id));
			}
			return out;
		}, [
			reading,
			placement,
			boxOf,
			leavingIds,
			currentIds,
			brief,
			props.mode
		]);
		const litId = reading.main?.id;
		const births = import_react.useMemo(() => {
			const out = new Map();
			for (const { id, link } of links) {
				const born = layoutBirth({
					main: false,
					link
				});
				if (born !== void 0) out.set(id, born);
			}
			return out;
		}, [links]);
		import_react.useLayoutEffect(() => {
			for (const one of reading.children) {
				if (flying.has(one.id)) continue;
				if (!arrivedNow.includes(one.id) && !joined.held.has(one.id)) continue;
				const box = boxOf(one.id);
				if (box === void 0) continue;
				const born = births.get(one.id);
				if (born === void 0) continue;
				setFlying((stood) => {
					if (stood.has(one.id)) return stood;
					const next = new Map(stood);
					next.set(one.id, {
						dx: Math.round(born.x - box.left),
						dy: Math.round(born.y - box.top),
						s: Math.min(BORN_SCALE, 44 / Math.max(1, box.width))
					});
					return next;
				});
			}
		}, [
			reading,
			arrivedNow,
			flying,
			joined.held,
			births,
			boxOf
		]);
		return import_react.createElement("div", {
			className: `superworker-overview${props.mode === "brief" ? " is-brief" : ""}`,
			ref: bodyRef
		}, placement.railVisible ? import_react.createElement("div", {
			className: "superworker-orail",
			style: { left: 16 }
		}, reading.legs.map((one) => {
			const on = one.id === litId;
			const pick = props.pick ?? null;
			const press = pick === null || !one.readable ? void 0 : () => pick(one.id);
			return import_react.createElement("button", {
				key: one.id,
				type: "button",
				className: [
					on ? "is-on" : "",
					one.readable ? "" : "is-elsewhere",
					one.waiting === true ? "is-need" : "",
					one.alert === true ? "is-broken" : ""
				].filter((word) => word.length > 0).join(" "),
				style: { width: railBarWidth(one.rows, on) },
				title: one.title ?? void 0,
				"aria-label": one.title ?? void 0,
				"aria-current": on ? "true" : void 0,
				disabled: press === void 0,
				onClick: press
			}, import_react.createElement("b", { "aria-hidden": "true" }));
		})) : null, import_react.createElement("div", {
			className: `superworker-ofield${settling ? " is-settle" : ""}${joining ? " is-join" : ""}${appearing ? " is-first" : ""}`,
			style: {
				"--superworker-plate-out": `${placement.plateOut}px`,
				"--superworker-orow-h": `24px`
			}
		}, links.length === 0 ? null : import_react.createElement("svg", {
			className: "superworker-olinks",
			"aria-hidden": "true"
		}, links.map(({ id, link }) => import_react.createElement("g", { key: id }, import_react.createElement("path", {
			className: "superworker-olink is-live",
			d: link.d
		}), import_react.createElement("circle", {
			className: "superworker-olink-dot",
			cx: link.fromX,
			cy: link.fromY,
			r: LINK_DOT_R
		})))), measured && reading.main !== null ? import_react.createElement(WindowPane, {
			box: placement.main,
			window: reading.main,
			main: true,
			leave: leavingIds.includes(reading.main.id),
			fresh: freshMarks.held.has(reading.main.id),
			born: void 0,
			grow: opening.has(reading.main.id),
			brief: linesOf(reading.main),
			now: props.now,
			go: props.go
		}) : null, reading.children.map((one) => {
			const box = boxOf(one.id);
			if (box === void 0 || !measured) return null;
			return import_react.createElement(WindowPane, {
				key: one.id,
				box,
				window: one,
				main: false,
				leave: leavingIds.includes(one.id),
				fresh: freshMarks.held.has(one.id),
				born: flying.get(one.id),
				grow: opening.has(one.id),
				brief: linesOf(one),
				now: props.now,
				go: props.go
			});
		}), spill === void 0 ? null : import_react.createElement("div", {
			className: "superworker-ospill",
			"aria-hidden": "true",
			style: {
				left: spill.left,
				top: spill.top,
				width: spill.width,
				height: spill.height
			}
		}, Array.from({ length: 3 }, (_, dot) => import_react.createElement("i", { key: dot })), import_react.createElement("span", { className: "superworker-num" }, `+${reading.hiddenChildren}`)), leavingIds.map((id) => {
			if (currentIds.has(id)) return null;
			const box = boxOf(id) ?? boxesRef.current.get(id);
			const window = windowsRef.current.get(id);
			if (box === void 0 || window === void 0) return null;
			return import_react.createElement(WindowPane, {
				key: id,
				box,
				window,
				main: false,
				leave: true,
				fresh: false,
				born: void 0,
				grow: false,
				brief: linesOf(window),
				now: props.now,
				go: props.go
			});
		}), past.map((pane) => import_react.createElement(WindowPane, {
			key: `past:${pane.id}`,
			box: pane.box,
			window: pane.window,
			main: pane.main,
			leave: true,
			verdict: false,
			fresh: false,
			born: void 0,
			grow: false,
			brief: linesOf(pane.window),
			now: props.now,
			go: null
		}))), import_react.createElement(OverviewModeControl, {
			mode: props.mode,
			onMode: props.onMode
		}));
	}
	//#endregion
	//#region src/client/overview-empty.tsx
	function OverviewEmptyStage(props) {
		return import_react.createElement("div", { className: "superworker-oempty" }, import_react.createElement("p", null, props.said));
	}
	//#endregion
	//#region src/client/launch-corner.tsx
	function LaunchCorner(props) {
		const [open, setOpen] = import_react.useState(false);
		const root = import_react.useRef(null);
		const close = import_react.useCallback(() => setOpen(false), []);
		import_react.useEffect(() => {
			if (!open) return;
			const onPointer = (event) => {
				if (event.target instanceof Node && root.current?.contains(event.target)) return;
				setOpen(false);
			};
			document.addEventListener("pointerdown", onPointer);
			return () => document.removeEventListener("pointerdown", onPointer);
		}, [open]);
		return import_react.createElement("div", {
			ref: root,
			className: `superworker-ofab${open ? " is-open" : ""}`
		}, props.children(close, open), import_react.createElement("button", {
			type: "button",
			className: "superworker-ofab-pin",
			"aria-label": props.pinLabel,
			"aria-expanded": open,
			disabled: props.pinDisabled === true,
			onClick: () => setOpen((value) => !value)
		}, import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "14",
			height: "14",
			"aria-hidden": "true"
		}, import_react.createElement("path", {
			d: "M6 3.1v5.8M3.1 6h5.8",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.4",
			strokeLinecap: "round"
		}))));
	}
	//#endregion
	//#region src/client/overview-launch.tsx
	function OverviewLaunch(props) {
		const t = useT();
		return import_react.createElement(LaunchCorner, {
			pinLabel: t("overview.launch.pin"),
			pinDisabled: props.busy
		}, (close) => import_react.createElement(import_react.Fragment, null, import_react.createElement("button", {
			type: "button",
			className: "superworker-unfold superworker-ofab-door is-route",
			"aria-label": t("overview.launch.route"),
			disabled: props.busy,
			onClick: () => {
				close();
				props.onRoute();
			}
		}, import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "14",
			height: "14",
			"aria-hidden": "true"
		}, import_react.createElement("path", {
			d: "M6 3.6 3.4 8.7M6 3.6l2.6 5.1",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.1"
		}), import_react.createElement("circle", {
			cx: "6",
			cy: "2.7",
			r: "1.3",
			fill: "currentColor"
		}), import_react.createElement("circle", {
			cx: "2.9",
			cy: "9.2",
			r: "1.3",
			fill: "currentColor"
		}), import_react.createElement("circle", {
			cx: "9.1",
			cy: "9.2",
			r: "1.3",
			fill: "currentColor"
		})), import_react.createElement("span", { className: "superworker-ofab-word" }, "/sw-route")), import_react.createElement("button", {
			type: "button",
			className: "superworker-unfold superworker-ofab-door is-conduct",
			"aria-label": t("overview.launch.conduct"),
			disabled: props.busy || !props.runnable,
			onClick: () => {
				close();
				props.onConduct();
			}
		}, import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "14",
			height: "14",
			"aria-hidden": "true"
		}, import_react.createElement("path", {
			d: "M4.2 2.9v6.2l5-3.1z",
			fill: "currentColor"
		})), import_react.createElement("span", { className: "superworker-ofab-word" }, "/sw-conduct"))));
	}
	const CAP = 1e3;
	const SCALE_MIN = .1;
	const SCALE_MAX = 2.4;
	const FOCUS_SCALE = 1.2;
	const FOCUS_MARGIN = 48;
	const TRANSPOSE_LIMIT = 40;
	const ROW_ROUNDS = 60;
	const OUTER_ROUNDS = 3;
	const LENS_BASES = ["recent", "all"];
	function lensNodesOf(project, base, scope) {
		if (scope !== null) {
			const owned = project.nodes.filter((node) => belongsTo(node, scope));
			if (owned.length > 0) return owned;
			const milestone = readMilestones(project).find((one) => one.cycleId === scope);
			if (milestone === void 0) return [];
			const stood = new Set(milestone.nodeIds);
			return project.nodes.filter((node) => stood.has(node.id));
		}
		if (base === "all") return project.nodes;
		const open = project.cycles.filter((cycle) => cycle.state !== "archived");
		const adrift = project.nodes.filter((node) => ownersOf(node).length === 0 && node.state !== "completed");
		if (open.length > 0 || adrift.length > 0) {
			const lines = new Set(open.map((cycle) => cycle.id));
			const moving = project.nodes.filter((node) => node.ownedBy.some((id) => lines.has(id)) || node.heldBy.some((id) => lines.has(id)) || ownersOf(node).length === 0 && node.state !== "completed");
			if (moving.length > 0) return moving;
		}
		const kept = new Set();
		let count = 0;
		for (const milestone of byDelivery(readMilestones(project))) {
			if (kept.size > 0 && count + milestone.count > 30) break;
			for (const id of milestone.nodeIds) kept.add(id);
			count += milestone.count;
		}
		return project.nodes.filter((node) => kept.has(node.id));
	}
	function lensRowsOf(project) {
		const count = new Map();
		for (const node of project.nodes) for (const owner of ownersOf(node)) count.set(owner, (count.get(owner) ?? 0) + 1);
		const row = (cycle) => ({
			cycle,
			count: count.get(cycle.id) ?? 0
		});
		const open = project.cycles.filter((cycle) => cycle.state !== "archived").map(row);
		const delivered = byDelivery(readMilestones(project)).flatMap((milestone) => {
			const cycle = project.cycles.find((one) => one.id === milestone.cycleId);
			if (cycle === void 0) return [];
			return [{
				cycle,
				count: count.get(cycle.id) ?? milestone.count
			}];
		});
		return [...open, ...delivered].filter((one) => one.count > 0);
	}
	function rankedOf(nodes) {
		const recordOrder = new Map(nodes.map((node, index) => [node.id, index]));
		return [...nodes].sort((left, right) => rankOf(left) - rankOf(right) || (right.stampAt?.getTime() ?? 0) - (left.stampAt?.getTime() ?? 0) || (recordOrder.get(left.id) ?? 0) - (recordOrder.get(right.id) ?? 0));
	}
	function neighboursOf(edges) {
		const up = new Map();
		const down = new Map();
		const push = (into, key, value) => {
			const held = into.get(key);
			if (held === void 0) into.set(key, [value]);
			else if (!held.includes(value)) held.push(value);
		};
		for (const edge of edges) {
			push(up, edge.to, edge.from);
			push(down, edge.from, edge.to);
		}
		return {
			up,
			down
		};
	}
	function islandsOf(ids, edges) {
		const parent = new Map(ids.map((id) => [id, id]));
		const find = (id) => {
			let root = id;
			while (parent.get(root) !== root) root = parent.get(root);
			let walk = id;
			while (parent.get(walk) !== root) {
				const next = parent.get(walk);
				parent.set(walk, root);
				walk = next;
			}
			return root;
		};
		for (const edge of edges) {
			if (!parent.has(edge.from) || !parent.has(edge.to)) continue;
			const left = find(edge.from);
			const right = find(edge.to);
			if (left !== right) parent.set(left, right);
		}
		const groups = new Map();
		for (const id of ids) {
			const root = find(id);
			const held = groups.get(root);
			if (held === void 0) groups.set(root, [id]);
			else held.push(id);
		}
		return [...groups.values()];
	}
	function medianOf(values) {
		if (values.length === 0) return null;
		const sorted = [...values].sort((left, right) => left - right);
		const half = sorted.length >> 1;
		return sorted.length % 2 === 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2;
	}
	function clusterBefore(left, right) {
		if (left === right) return 0;
		if (left === void 0) return 1;
		if (right === void 0) return -1;
		return left < right ? -1 : 1;
	}
	function layoutIsland(members, edges, up, rank, open, cluster) {
		const inside = new Set(members);
		const wires = edges.filter((edge) => inside.has(edge.from) && inside.has(edge.to));
		const depth = depthsOf(members, up);
		const slotDepth = new Map();
		const chainUp = new Map();
		const chainDown = new Map();
		const chainCluster = new Map();
		const chainRank = new Map();
		const seed = (id, source) => {
			chainUp.set(id, []);
			chainDown.set(id, []);
			const mine = cluster.get(source);
			if (mine !== void 0) chainCluster.set(id, mine);
			chainRank.set(id, rank.get(source) ?? 0);
		};
		for (const id of members) seed(id, id);
		const segments = [];
		const slotIds = new Map();
		for (const edge of wires) {
			const span = (depth.get(edge.to) ?? 0) - (depth.get(edge.from) ?? 0);
			const key = `${edge.from}>${edge.to}`;
			let prev = edge.from;
			if (span >= 2 && !slotIds.has(key)) {
				const slots = [];
				for (let at = 1; at < span; at += 1) {
					const id = `${key}#${String(at)}`;
					slots.push(id);
					slotDepth.set(id, (depth.get(edge.from) ?? 0) + at);
					inside.add(id);
					seed(id, edge.from);
					segments.push([prev, id]);
					prev = id;
				}
				slotIds.set(key, slots);
			}
			segments.push([prev, edge.to]);
			chainDown.get(prev).push(edge.to);
			chainUp.get(edge.to).push(prev);
		}
		const layers = [];
		for (const id of members) {
			const at = depth.get(id) ?? 0;
			while (layers.length <= at) layers.push([]);
			layers[at].push(id);
		}
		for (const [id, at] of slotDepth) {
			while (layers.length <= at) layers.push([]);
			layers[at].push(id);
		}
		const position = new Map();
		const sync = (layer) => {
			const span = Math.max(1, layer.length - 1);
			layer.forEach((id, at) => position.set(id, at / span));
		};
		const orderBy = (layer, toward) => {
			const keyed = layer.map((id, at) => {
				const near = ((toward === "up" ? chainUp.get(id) : chainDown.get(id)) ?? []).filter((other) => inside.has(other)).map((other) => position.get(other)).filter((value) => value !== void 0);
				return {
					id,
					mean: near.length > 0 ? near.reduce((sum, value) => sum + value, 0) / near.length : position.get(id) ?? at,
					at
				};
			});
			keyed.sort((left, right) => left.mean - right.mean || left.at - right.at);
			layer.splice(0, layer.length, ...keyed.map((entry) => entry.id));
			sync(layer);
		};
		const crossings = (left, right) => {
			const order = new Map(right.map((id, at) => [id, at]));
			let count = 0;
			for (let i = 0; i < left.length; i += 1) for (let j = i + 1; j < left.length; j += 1) for (const a of chainDown.get(left[i]) ?? []) for (const b of chainDown.get(left[j]) ?? []) if ((order.get(a) ?? 0) > (order.get(b) ?? 0)) count += 1;
			return count;
		};
		const transpose = (layer, other) => {
			if (other === void 0) return;
			if (layer.length > TRANSPOSE_LIMIT) return;
			for (let i = 0; i + 1 < layer.length; i += 1) {
				const before = crossings(layer, other);
				const held = layer[i];
				layer[i] = layer[i + 1];
				layer[i + 1] = held;
				if (crossings(layer, other) >= before) {
					const back = layer[i];
					layer[i] = layer[i + 1];
					layer[i + 1] = back;
				} else sync(layer);
			}
		};
		for (const layer of layers) layer.sort((left, right) => clusterBefore(chainCluster.get(left), chainCluster.get(right)) || (chainRank.get(left) ?? 0) - (chainRank.get(right) ?? 0));
		layers.forEach(sync);
		for (let index = 1; index < layers.length; index += 1) {
			orderBy(layers[index], "up");
			transpose(layers[index - 1], layers[index]);
		}
		for (let pass = 0; pass < 6; pass += 1) if (pass % 2 === 0) for (let index = 1; index < layers.length; index += 1) {
			orderBy(layers[index], "up");
			transpose(layers[index - 1], layers[index]);
		}
		else for (let index = layers.length - 2; index >= 0; index -= 1) {
			orderBy(layers[index], "down");
			transpose(layers[index + 1], layers[index]);
		}
		const row = new Map();
		let rows = 1;
		const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
		const resetRows = () => {
			rows = 1;
			for (const layer of layers) rows = Math.max(rows, layer.length);
			for (const layer of layers) {
				const off = Math.round((rows - layer.length) / 2);
				layer.forEach((id, at) => row.set(id, off + at));
			}
		};
		const solveRows = (rounds) => {
			for (let round = 0; round < rounds; round += 1) {
				const forward = round % 2 === 0;
				const from = forward ? 1 : layers.length - 2;
				const to = forward ? layers.length : -1;
				const step = forward ? 1 : -1;
				for (let index = from; index !== to; index += step) {
					const layer = layers[index];
					for (let at = 0; at < layer.length; at += 1) {
						const id = layer[at];
						const want = medianOf([...chainUp.get(id) ?? [], ...chainDown.get(id) ?? []].filter((other) => inside.has(other)).map((other) => row.get(other)).filter((value) => value !== void 0));
						if (want === null) continue;
						const low = at > 0 ? (row.get(layer[at - 1]) ?? 0) + 1 : -Infinity;
						const high = at < layer.length - 1 ? (row.get(layer[at + 1]) ?? 0) - 1 : Infinity;
						row.set(id, clamp(Math.round(want), low, high));
					}
				}
			}
		};
		const orderByRows = () => {
			for (const layer of layers) {
				const values = layer.map((id) => row.get(id) ?? 0);
				const low = Math.min(...values);
				const high = Math.max(...values);
				for (const id of layer) position.set(id, high > low ? ((row.get(id) ?? 0) - low) / (high - low) : .5);
			}
			for (let index = 1; index < layers.length; index += 1) {
				orderBy(layers[index], "up");
				transpose(layers[index - 1], layers[index]);
			}
			for (let index = layers.length - 2; index >= 0; index -= 1) {
				orderBy(layers[index], "down");
				transpose(layers[index + 1], layers[index]);
			}
		};
		const pitch = 148;
		const cost = () => segments.reduce((sum, [from, to]) => sum + Math.abs((row.get(to) ?? 0) - (row.get(from) ?? 0)), 0);
		resetRows();
		solveRows(ROW_ROUNDS);
		let best = {
			cost: cost(),
			rows: new Map(row)
		};
		for (let round = 0; round < OUTER_ROUNDS; round += 1) {
			orderByRows();
			resetRows();
			solveRows(ROW_ROUNDS);
			const now = cost();
			if (now < best.cost) best = {
				cost: now,
				rows: new Map(row)
			};
		}
		if (best.cost < cost()) {
			row.clear();
			for (const [id, value] of best.rows) row.set(id, value);
		}
		let top = Infinity;
		for (const value of row.values()) top = Math.min(top, value);
		const pos = {};
		let used = 1;
		const atOf = (id) => (row.get(id) ?? 0) - top;
		for (const id of members) {
			const at = atOf(id);
			used = Math.max(used, at + 1);
			pos[id] = {
				x: (depth.get(id) ?? 0) * 490 + 190,
				y: at * pitch + 48
			};
		}
		for (const id of slotDepth.keys()) used = Math.max(used, atOf(id) + 1);
		const routes = {};
		for (const [key, slots] of slotIds) routes[key] = slots.map((id) => ({
			x: slotDepth.get(id) * 490 + 190,
			y: atOf(id) * pitch + 48
		}));
		return {
			pos,
			routes,
			width: layers.length * 380 + (layers.length - 1) * 110,
			height: (used - 1) * pitch + 96,
			open: members.filter((id) => open.has(id)).length
		};
	}
	function place(input) {
		const cap = input.cap ?? 1e3;
		const focus = input.focus ?? null;
		const { up, down } = neighboursOf(input.edges);
		const ranked = rankedOf(input.nodes);
		const drawn = ranked.slice(0, cap);
		const have = new Set(drawn.map((node) => node.id));
		if (focus !== null && !have.has(focus)) {
			const held = input.nodes.find((node) => node.id === focus);
			if (held !== void 0) {
				drawn.unshift(held);
				have.add(held.id);
			}
		}
		if (focus !== null) for (const id of [...up.get(focus) ?? [], ...down.get(focus) ?? []]) {
			if (have.has(id)) continue;
			const held = input.nodes.find((node) => node.id === id);
			if (held === void 0) continue;
			drawn.unshift(held);
			have.add(held.id);
		}
		const ids = drawn.map((node) => node.id);
		const inside = new Set(ids);
		const wires = input.edges.filter((edge) => inside.has(edge.from) && inside.has(edge.to));
		const rank = new Map(ranked.map((node, index) => [node.id, index]));
		const cluster = new Map();
		for (const node of drawn) {
			const mine = node.ownedBy[0];
			if (mine !== void 0) cluster.set(node.id, mine);
		}
		const open = new Set(drawn.filter((node) => node.state !== "completed").map((node) => node.id));
		const islands = islandsOf(ids, wires).map((members) => layoutIsland(members, wires, up, rank, open, cluster)).sort((left, right) => (right.open > 0 ? 1 : 0) - (left.open > 0 ? 1 : 0) || right.open - left.open || right.width * right.height - left.width * left.height);
		const shelves = [];
		let shelf = null;
		for (const island of islands) {
			const isOpen = island.open > 0;
			if (shelf === null || shelf.open !== isOpen || shelf.width + 160 + island.width > 6600) {
				shelf = {
					width: island.width,
					open: isOpen,
					items: [island]
				};
				shelves.push(shelf.items);
			} else {
				shelf.width += 160 + island.width;
				shelf.items.push(island);
			}
		}
		const pos = {};
		const routes = {};
		let top = 56;
		let width = 492;
		for (const items of shelves) {
			let x = 56;
			let tall = 0;
			for (const island of items) {
				for (const [id, at] of Object.entries(island.pos)) pos[id] = {
					x: x + at.x,
					y: top + at.y
				};
				for (const [key, slots] of Object.entries(island.routes)) routes[key] = slots.map((slot) => ({
					x: x + slot.x,
					y: top + slot.y
				}));
				x += island.width + 160;
				tall = Math.max(tall, island.height);
			}
			width = Math.max(width, x - 160 + 56);
			top += tall + 220;
		}
		const height = Math.max(208, top - 220 + 56);
		const byX = new Map();
		for (const [id, point] of Object.entries(pos)) {
			const held = byX.get(point.x);
			if (held === void 0) byX.set(point.x, [{
				id,
				y: point.y
			}]);
			else held.push({
				id,
				y: point.y
			});
		}
		return {
			drawn,
			columns: [...byX.keys()].sort((left, right) => left - right).map((x) => (byX.get(x) ?? []).sort((left, right) => left.y - right.y).map((entry) => entry.id)),
			pos,
			routes,
			width,
			height,
			up: Object.fromEntries([...up].filter(([id]) => pos[id] !== void 0).map(([id, list]) => [id, list.filter((other) => pos[other] !== void 0)])),
			down: Object.fromEntries([...down].filter(([id]) => pos[id] !== void 0).map(([id, list]) => [id, list.filter((other) => pos[other] !== void 0)]))
		};
	}
	const wireSegment = (x1, y1, x2, y2) => {
		const bend = Math.max(36, (x2 - x1) * .5);
		return `C${String(x1 + bend)} ${String(y1)},${String(x2 - bend)} ${String(y2)},${String(x2)} ${String(y2)}`;
	};
	function wirePath(from, to) {
		const x1 = from.x + 190;
		return `M${String(x1)} ${String(from.y)}${wireSegment(x1, from.y, to.x - 190, to.y)}`;
	}
	function wirePathThrough(from, to, slots) {
		if (slots.length === 0) return wirePath(from, to);
		let x = from.x + 190;
		let y = from.y;
		let d = `M${String(x)} ${String(y)}`;
		for (const slot of slots) {
			d += wireSegment(x, y, slot.x - 190, slot.y);
			d += `L${String(slot.x + 190)} ${String(slot.y)}`;
			x = slot.x + 190;
			y = slot.y;
		}
		d += wireSegment(x, y, to.x - 190, to.y);
		return d;
	}
	function behindOf(project, scope) {
		if (scope !== null) return new Set();
		const day = new Set(lensNodesOf(project, "recent", null).map((node) => node.id));
		const behind = new Set();
		for (const node of project.nodes) {
			if (day.has(node.id) || node.gate !== null) continue;
			behind.add(node.id);
		}
		return behind;
	}
	function emphasisOf(placement, focus, scope, spotlight = null) {
		if (spotlight !== null) {
			const lit = new Set();
			for (const node of placement.drawn) if (ownersOf(node).includes(spotlight)) lit.add(node.id);
			if (lit.size > 0) return {
				lit,
				ahead: new Set()
			};
		}
		if (scope === null) {
			const lit = new Set();
			if (focus !== null && placement.pos[focus] !== void 0) {
				lit.add(focus);
				for (const id of placement.up[focus] ?? []) lit.add(id);
				for (const id of placement.down[focus] ?? []) lit.add(id);
			}
			for (const node of placement.drawn) if (node.gate !== null) lit.add(node.id);
			return {
				lit,
				ahead: new Set()
			};
		}
		const lit = new Set();
		const ahead = new Set();
		for (const node of placement.drawn) if (belongsTo(node, scope)) lit.add(node.id);
		else if (ownersOf(node).length === 0 && node.id !== focus) ahead.add(node.id);
		if (focus !== null && placement.pos[focus] !== void 0) lit.add(focus);
		return {
			lit,
			ahead
		};
	}
	function clampView(view, size, placement) {
		const width = placement.width * view.s;
		const height = placement.height * view.s;
		const tx = width <= size.w ? (size.w - width) / 2 : Math.min(0, Math.max(size.w - width, view.tx));
		const ty = height <= size.h ? (size.h - height) / 2 : Math.min(0, Math.max(size.h - height, view.ty));
		return tx === view.tx && ty === view.ty ? view : {
			s: view.s,
			tx,
			ty
		};
	}
	function panBounds(size, placement, s) {
		const width = placement.width * s;
		const height = placement.height * s;
		const edgeX = Math.min(246, placement.width / 2, size.w / 2) * s;
		const edgeY = Math.min(104, placement.height / 2, size.h / 2) * s;
		return {
			minX: Math.min(size.w - width, size.w / 2 - width + edgeX),
			maxX: Math.max(0, size.w / 2 - edgeX),
			minY: Math.min(size.h - height, size.h / 2 - height + edgeY),
			maxY: Math.max(0, size.h / 2 - edgeY)
		};
	}
	function panView(view, size, placement) {
		const box = panBounds(size, placement, view.s);
		const tx = Math.min(box.maxX, Math.max(box.minX, view.tx));
		const ty = Math.min(box.maxY, Math.max(box.minY, view.ty));
		return tx === view.tx && ty === view.ty ? view : {
			s: view.s,
			tx,
			ty
		};
	}
	const RUBBER_REACH = .22;
	const RUBBER_GIVE = .55;
	function rubber(over, reach) {
		return over * reach * RUBBER_GIVE / (reach + over * RUBBER_GIVE);
	}
	function rubberView(view, size, placement) {
		const box = panBounds(size, placement, view.s);
		const reachX = size.w * RUBBER_REACH;
		const reachY = size.h * RUBBER_REACH;
		const tx = view.tx > box.maxX ? box.maxX + rubber(view.tx - box.maxX, reachX) : view.tx < box.minX ? box.minX - rubber(box.minX - view.tx, reachX) : view.tx;
		const ty = view.ty > box.maxY ? box.maxY + rubber(view.ty - box.maxY, reachY) : view.ty < box.minY ? box.minY - rubber(box.minY - view.ty, reachY) : view.ty;
		return tx === view.tx && ty === view.ty ? view : {
			s: view.s,
			tx,
			ty
		};
	}
	function fitView(size, placement) {
		const s = Math.max(SCALE_MIN, Math.min(1, Math.min(size.w / placement.width, size.h / placement.height) * .96));
		return clampView({
			s,
			tx: (size.w - placement.width * s) / 2,
			ty: (size.h - placement.height * s) / 2
		}, size, placement);
	}
	function focusView(size, placement, focus) {
		const at = focus === null ? void 0 : placement.pos[focus];
		if (focus === null || at === void 0) return fitView(size, placement);
		const roomy = Math.min(FOCUS_SCALE, (size.w - FOCUS_MARGIN) / 380, (size.h - FOCUS_MARGIN) / 96);
		const whole = Math.min((size.w - 96) / placement.width, (size.h - 96) / placement.height);
		const s = Math.max(SCALE_MIN, whole >= .62 ? Math.min(roomy, whole) : roomy);
		const wanted = {
			s,
			tx: size.w / 2 - at.x * s,
			ty: size.h / 2 - at.y * s
		};
		return panView(s <= whole ? {
			s,
			tx: Math.min(size.w - FOCUS_MARGIN - placement.width * s, Math.max(FOCUS_MARGIN, wanted.tx)),
			ty: Math.min(size.h - FOCUS_MARGIN - placement.height * s, Math.max(FOCUS_MARGIN, wanted.ty))
		} : wanted, size, placement);
	}
	function zoomAt(view, at, next) {
		const s = Math.max(SCALE_MIN, Math.min(SCALE_MAX, next));
		return {
			s,
			tx: at.x - (at.x - view.tx) * (s / view.s),
			ty: at.y - (at.y - view.ty) * (s / view.s)
		};
	}
	function lodOf(s) {
		if (s < .62) return "dot";
		if (s < .92) return "mid";
		return "full";
	}
	//#endregion
	//#region src/client/nodes.ts
	const ID_WIDTH = 8;
	function shortId(id) {
		return id.length > ID_WIDTH ? id.slice(0, ID_WIDTH) : id;
	}
	function nodeName(node) {
		return node.title ?? shortId(node.id);
	}
	function nodeHover(node) {
		const short = shortId(node.id);
		return node.title === void 0 || node.title === short ? nodeName(node) : `${node.title} · ${short}`;
	}
	function lineHover(title, id) {
		return title === void 0 ? id : `${title} · ${id}`;
	}
	function lineName(title, id) {
		return title ?? id;
	}
	//#endregion
	//#region src/client/map.tsx
	const FALLBACK = {
		w: 1280,
		h: 720
	};
	const SETTLE_MS = 240;
	const PAN_SLOP = 4;
	const OWN_LAYER = ".superworker-tools, .superworker-lens";
	function onOwnLayer(target) {
		const element = target;
		return element !== null && typeof element.closest === "function" && element.closest(OWN_LAYER) !== null;
	}
	function settleAt(t) {
		const left = t - 1;
		return 1 + left * left * (2 * left + 1);
	}
	function MapBody(props) {
		const t = useT();
		const field = import_react.useRef(null);
		const view = import_react.useRef({
			s: 1,
			tx: 0,
			ty: 0
		});
		const dragged = import_react.useRef(false);
		const pointerDown = import_react.useRef(false);
		const panning = import_react.useRef(null);
		const touchId = import_react.useRef(null);
		const pinch = import_react.useRef(null);
		const settling = import_react.useRef(null);
		const [size, setSize] = import_react.useState(FALLBACK);
		const [camera, setCamera] = import_react.useState(view.current);
		const [mode, setMode] = import_react.useState("focus");
		const [grabbing, setGrabbing] = import_react.useState(false);
		const [focusId, setFocusId] = import_react.useState(null);
		const [lensOpen, setLensOpen] = import_react.useState(false);
		const scope = props.scope;
		const drawn = import_react.useMemo(() => props.project === null ? [] : lensNodesOf(props.project, props.lens, scope), [
			props.project,
			props.lens,
			scope
		]);
		const edges = props.project?.graph.edges ?? [];
		const head = import_react.useMemo(() => rankedOf(drawn)[0]?.id ?? null, [drawn]);
		const lensRows = import_react.useMemo(() => props.project === null ? [] : lensRowsOf(props.project), [props.project]);
		const focusLine = scope === null || props.project === null ? null : props.project.cycles.find((cycle) => cycle.id === scope) ?? null;
		const lensWord = props.lens === "recent" ? t("map.lens.recent") : t("map.lens.all");
		const lensLabel = focusLine === null ? lensWord : lineName(focusLine.title, focusLine.id);
		const drawnScope = import_react.useRef(scope);
		import_react.useLayoutEffect(() => {
			const moved = drawnScope.current !== scope;
			drawnScope.current = scope;
			if (moved) {
				setFocusId(head);
				setMode("focus");
				return;
			}
			if (focusId !== null && drawn.some((node) => node.id === focusId)) return;
			setFocusId(head);
		}, [
			scope,
			drawn,
			focusId,
			head
		]);
		import_react.useLayoutEffect(() => {
			const asked = props.focusJump;
			if (asked === null || asked.kind !== "node") return;
			setFocusId(asked.id);
			setMode("focus");
			if (drawn.some((node) => node.id === asked.id)) return;
			if (props.project === null || props.project.nodeById[asked.id] === void 0) return;
			props.onLens("all");
		}, [props.focusJump]);
		const placement = import_react.useMemo(() => place({
			nodes: drawn,
			edges,
			cap: CAP,
			focus: focusId
		}), [
			drawn,
			edges,
			focusId
		]);
		const emphasis = import_react.useMemo(() => emphasisOf(placement, focusId, scope, props.spotlight), [
			placement,
			focusId,
			scope,
			props.spotlight
		]);
		const behind = import_react.useMemo(() => props.project === null ? new Set() : behindOf(props.project, scope), [props.project, scope]);
		const commit = import_react.useCallback((next) => {
			view.current = next;
			setCamera(next);
		}, []);
		const stopSettle = import_react.useCallback(() => {
			if (settling.current === null) return;
			cancelAnimationFrame(settling.current);
			settling.current = null;
		}, []);
		const springBack = import_react.useCallback((rest) => {
			stopSettle();
			const from = view.current;
			const dx = rest.tx - from.tx;
			const dy = rest.ty - from.ty;
			if (Math.abs(dx) < .5 && Math.abs(dy) < .5) {
				commit(rest);
				return;
			}
			const started = performance.now();
			const step = (now) => {
				const t = Math.min(1, (now - started) / SETTLE_MS);
				const k = settleAt(t);
				commit({
					s: from.s,
					tx: from.tx + dx * k,
					ty: from.ty + dy * k
				});
				if (t < 1) {
					settling.current = requestAnimationFrame(step);
					return;
				}
				settling.current = null;
				commit(rest);
			};
			settling.current = requestAnimationFrame(step);
		}, [commit, stopSettle]);
		import_react.useEffect(() => stopSettle, [stopSettle]);
		const measure = import_react.useCallback(() => {
			const held = field.current;
			if (held === null) return;
			const rect = held.getBoundingClientRect();
			setSize({
				w: rect.width > 0 ? rect.width : FALLBACK.w,
				h: rect.height > 0 ? rect.height : FALLBACK.h
			});
		}, []);
		import_react.useLayoutEffect(() => {
			if (props.active) measure();
		}, [props.active, measure]);
		import_react.useEffect(() => {
			const onResize = () => {
				if (props.active) measure();
			};
			window.addEventListener("resize", onResize);
			return () => window.removeEventListener("resize", onResize);
		}, [props.active, measure]);
		import_react.useLayoutEffect(() => {
			if (props.project === null) return;
			if (mode === "fit") {
				stopSettle();
				commit(fitView(size, placement));
			} else if (mode === "focus") {
				stopSettle();
				commit(focusView(size, placement, focusId));
			} else if (panning.current === null && pinch.current === null && settling.current === null) commit(panView(view.current, size, placement));
		}, [
			props.project,
			placement,
			mode,
			focusId,
			size,
			commit,
			stopSettle
		]);
		import_react.useEffect(() => {
			const held = field.current;
			if (held === null) return void 0;
			const onWheel = (event) => {
				if (event.ctrlKey) return;
				if (onOwnLayer(event.target)) return;
				event.preventDefault();
				stopSettle();
				const rect = held.getBoundingClientRect();
				const next = zoomAt(view.current, {
					x: event.clientX - rect.left,
					y: event.clientY - rect.top
				}, view.current.s * Math.exp(-event.deltaY * .0015));
				commit(panView(next, size, placement));
				setMode("free");
			};
			held.addEventListener("wheel", onWheel, { passive: false });
			return () => held.removeEventListener("wheel", onWheel);
		}, [
			commit,
			size,
			placement,
			props.active,
			stopSettle
		]);
		const beginPan = import_react.useCallback((x, y) => {
			stopSettle();
			panning.current = {
				x,
				y,
				tx: view.current.tx,
				ty: view.current.ty,
				moved: false,
				captured: false
			};
			dragged.current = false;
		}, [stopSettle]);
		const dragPan = import_react.useCallback((x, y) => {
			const held = panning.current;
			if (held === null) return;
			const dx = x - held.x;
			const dy = y - held.y;
			if (!held.moved && Math.abs(dx) + Math.abs(dy) < PAN_SLOP) return;
			held.moved = true;
			dragged.current = true;
			setGrabbing(true);
			commit(rubberView({
				s: view.current.s,
				tx: held.tx + dx,
				ty: held.ty + dy
			}, size, placement));
			setMode("free");
		}, [
			commit,
			size,
			placement
		]);
		const endPan = import_react.useCallback(() => {
			if (panning.current === null) return;
			panning.current = null;
			setGrabbing(false);
			const rest = panView(view.current, size, placement);
			if (rest !== view.current) springBack(rest);
		}, [
			size,
			placement,
			springBack
		]);
		import_react.useEffect(() => {
			const held = field.current;
			if (held === null) return void 0;
			const localAt = (x, y) => {
				const rect = held.getBoundingClientRect();
				return {
					x: x - rect.left,
					y: y - rect.top
				};
			};
			const fingerOf = (event, id) => {
				for (const touch of event.touches) if (touch.identifier === id) return touch;
				return null;
			};
			const owned = (event) => touchId.current === null ? null : fingerOf(event, touchId.current);
			const lifted = (event) => {
				if (touchId.current === null) return null;
				for (const touch of event.changedTouches) if (touch.identifier === touchId.current) return touch;
				return null;
			};
			const pinchFrom = (a, b) => {
				stopSettle();
				pinch.current = {
					a: a.identifier,
					b: b.identifier,
					dist: Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY),
					mid: localAt((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2),
					s: view.current.s,
					tx: view.current.tx,
					ty: view.current.ty,
					moved: false
				};
				panning.current = null;
			};
			const pinchEnd = () => {
				pinch.current = null;
				touchId.current = null;
				setGrabbing(false);
			};
			const onTouchStart = (event) => {
				if (pinch.current !== null) return;
				if (panning.current !== null) {
					const a = owned(event);
					let joined = null;
					for (const touch of event.changedTouches) if (touch.identifier !== touchId.current) {
						joined = touch;
						break;
					}
					if (a !== null && joined !== null) pinchFrom(a, joined);
					return;
				}
				if (onOwnLayer(event.target)) return;
				const first = event.changedTouches[0];
				if (first === void 0) return;
				touchId.current = first.identifier;
				beginPan(first.clientX, first.clientY);
				let second = null;
				for (const touch of event.changedTouches) if (touch.identifier !== first.identifier) {
					second = touch;
					break;
				}
				if (second !== null) pinchFrom(first, second);
			};
			const onTouchMove = (event) => {
				const origin = pinch.current;
				if (origin !== null) {
					const a = fingerOf(event, origin.a);
					const b = fingerOf(event, origin.b);
					if (a === null || b === null) {
						pinchEnd();
						return;
					}
					event.preventDefault();
					const mid = localAt((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
					const dist = Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);
					commit(panView(zoomAt({
						s: origin.s,
						tx: origin.tx + mid.x - origin.mid.x,
						ty: origin.ty + mid.y - origin.mid.y
					}, mid, origin.s * (dist / origin.dist)), size, placement));
					if (!origin.moved) {
						origin.moved = true;
						dragged.current = true;
						setMode("free");
					}
					return;
				}
				const touch = owned(event);
				if (touch === null) return;
				event.preventDefault();
				dragPan(touch.clientX, touch.clientY);
			};
			const onTouchEnd = (event) => {
				const origin = pinch.current;
				if (origin !== null) {
					for (const touch of event.changedTouches) if (touch.identifier === origin.a || touch.identifier === origin.b) {
						pinchEnd();
						return;
					}
					return;
				}
				if (lifted(event) === null) return;
				touchId.current = null;
				endPan();
			};
			const onPagePinch = (event) => {
				event.preventDefault();
			};
			held.addEventListener("touchstart", onTouchStart, { passive: false });
			held.addEventListener("touchmove", onTouchMove, { passive: false });
			held.addEventListener("touchend", onTouchEnd);
			held.addEventListener("touchcancel", onTouchEnd);
			held.addEventListener("gesturestart", onPagePinch);
			return () => {
				held.removeEventListener("touchstart", onTouchStart);
				held.removeEventListener("touchmove", onTouchMove);
				held.removeEventListener("touchend", onTouchEnd);
				held.removeEventListener("touchcancel", onTouchEnd);
				held.removeEventListener("gesturestart", onPagePinch);
			};
		}, [
			beginPan,
			dragPan,
			endPan,
			commit,
			size,
			placement,
			stopSettle
		]);
		const onPointerDown = (event) => {
			if (event.pointerType === "touch") return;
			if (onOwnLayer(event.target)) return;
			beginPan(event.clientX, event.clientY);
		};
		const onPointerMove = (event) => {
			if (event.pointerType === "touch") return;
			const held = panning.current;
			if (held === null) return;
			const dx = event.clientX - held.x;
			const dy = event.clientY - held.y;
			if (!held.moved && Math.abs(dx) + Math.abs(dy) < PAN_SLOP) return;
			if (!held.moved && !held.captured && typeof event.currentTarget.setPointerCapture === "function") {
				held.captured = true;
				try {
					event.currentTarget.setPointerCapture(event.pointerId);
				} catch {
					held.captured = false;
				}
			}
			dragPan(event.clientX, event.clientY);
		};
		const onPointerEnd = (event) => {
			if (event.pointerType === "touch") return;
			if (panning.current !== null && panning.current.captured) try {
				event.currentTarget.releasePointerCapture(event.pointerId);
			} catch {}
			endPan();
		};
		const press = (node) => {
			if (dragged.current) {
				dragged.current = false;
				return;
			}
			if (focusId !== node.id || mode !== "focus") {
				setFocusId(node.id);
				setMode("focus");
				return;
			}
			const target = props.go?.targetOf(node) ?? null;
			if (target !== null) props.go?.open(target);
		};
		const lod = lodOf(camera.s);
		const canvasStyle = {
			width: `${String(placement.width)}px`,
			height: `${String(placement.height)}px`,
			transform: `translate(${String(camera.tx)}px, ${String(camera.ty)}px) scale(${String(camera.s)})`,
			["--s"]: String(camera.s)
		};
		return import_react.createElement("div", {
			className: "superworker-map",
			hidden: props.hidden,
			style: {
				["--card-w"]: `${String(380)}px`,
				["--card-h"]: `${String(96)}px`
			}
		}, import_react.createElement("div", {
			className: `superworker-field is-lod-${lod}${grabbing ? " is-panning" : ""}${scope === null ? "" : " is-scoped"}`,
			ref: field,
			role: "region",
			"aria-label": t("map.region.aria"),
			onPointerDown: (event) => {
				pointerDown.current = true;
				onPointerDown(event);
			},
			onKeyDown: (event) => {
				if (event.key === "Tab") pointerDown.current = false;
			},
			onPointerMove,
			onPointerUp: onPointerEnd,
			onPointerCancel: onPointerEnd,
			onPointerLeave: onPointerEnd
		}, import_react.createElement("div", {
			className: "superworker-canvas",
			style: canvasStyle
		}, import_react.createElement("svg", {
			className: "superworker-wires",
			width: placement.width,
			height: placement.height,
			"aria-hidden": "true"
		}, import_react.createElement("g", null, edges.filter((edge) => placement.pos[edge.from] !== void 0 && placement.pos[edge.to] !== void 0).map((edge) => import_react.createElement("path", {
			key: `${edge.from}:${edge.to}`,
			className: `superworker-mwire${emphasis.lit.has(edge.from) && emphasis.lit.has(edge.to) ? " is-lit" : ""}`,
			"data-from": edge.from,
			"data-to": edge.to,
			d: wirePathThrough(placement.pos[edge.from], placement.pos[edge.to], placement.routes[`${edge.from}>${edge.to}`] ?? [])
		})))), import_react.createElement("div", { className: "superworker-mnodes" }, placement.drawn.map((node) => {
			const at = placement.pos[node.id];
			const project = props.project;
			if (at === void 0 || project === null) return null;
			return import_react.createElement(Card, {
				key: node.id,
				node,
				point: at,
				lit: emphasis.lit.has(node.id),
				ahead: emphasis.ahead.has(node.id),
				behind: behind.has(node.id),
				focused: node.id === focusId,
				go: props.go,
				at: project.at,
				t,
				tag: scope !== null,
				onSpotCycle: props.onSpotlight,
				onPickCycle: props.onFocusCycle,
				pointerDown,
				dead: props.stranded[node.id] ?? null,
				onPress: () => press(node)
			});
		}))), import_react.createElement(LensControl, {
			id: "map-lens",
			label: lensLabel,
			hover: focusLine === null ? void 0 : lineHover(focusLine.title, focusLine.id),
			pillAria: t("map.lens.pill.aria"),
			popAria: t("map.lens.pop.aria"),
			open: lensOpen,
			onToggle: () => setLensOpen((open) => !open),
			clearTitle: scope === null ? void 0 : t("map.lens.clear.title"),
			onClear: scope === null ? void 0 : () => props.onFocusCycle(null),
			markTitle: t("state.running"),
			picked: scope,
			rows: lensRows.map(({ cycle, count }) => ({
				id: cycle.id,
				mark: cycle.state !== "archived",
				name: lineName(cycle.title, cycle.id),
				hover: lineHover(cycle.title, cycle.id),
				trailing: String(count)
			})),
			onPick: (cycleId) => {
				props.onFocusCycle(cycleId);
				setLensOpen(false);
			},
			head: import_react.createElement("div", {
				className: "superworker-seg",
				role: "group",
				"aria-label": t("map.lens.modes.aria")
			}, LENS_BASES.map((base) => import_react.createElement("button", {
				key: base,
				type: "button",
				className: "superworker-segbtn",
				"aria-pressed": scope === null && props.lens === base,
				onClick: () => {
					props.onLens(base);
					setLensOpen(false);
				}
			}, base === "recent" ? t("map.lens.recent") : t("map.lens.all"))))
		}), import_react.createElement("div", { className: "superworker-tools" }, import_react.createElement("button", {
			type: "button",
			className: "superworker-tool",
			id: "map-fit",
			"aria-pressed": mode === "fit",
			"aria-label": t("map.overview.aria"),
			title: t("map.overview.aria"),
			onClick: () => setMode(mode === "fit" ? "focus" : "fit")
		}, import_react.createElement("svg", {
			viewBox: "0 0 15 15",
			"aria-hidden": "true"
		}, import_react.createElement("circle", {
			cx: "6.6",
			cy: "6.6",
			r: "4.1"
		}), import_react.createElement("path", { d: "M9.7 9.7 L13.2 13.2" }))), import_react.createElement("button", {
			type: "button",
			className: "superworker-tool",
			id: "map-refresh",
			"aria-label": t("map.refresh.aria"),
			title: t("map.refresh.aria"),
			onClick: props.onRefresh
		}, import_react.createElement("svg", {
			viewBox: "0 0 15 15",
			"aria-hidden": "true"
		}, import_react.createElement("path", { d: "M2.8 7.6a4.8 4.8 0 1 1 1.5 3.4" }), import_react.createElement("path", { d: "M2.8 3.6v4h4" }))))));
	}
	function keyboardFocused(element) {
		try {
			return element.matches(":focus-visible");
		} catch {
			return false;
		}
	}
	function Card(props) {
		const { node, t } = props;
		const target = props.go === null ? null : props.go.targetOf(node);
		const name = nodeHover(node);
		const hover = [name, momentTitle(t, node, props.at)].filter((one) => one.length > 0).join(" · ");
		const canGo = target !== null;
		const moment = node.stampAt;
		const dead = props.dead !== null && props.dead.length > 0;
		const owners = ownersOf(node);
		const unassigned = node.state !== "completed" && owners.length === 0;
		const hand = !props.tag && owners.length > 0;
		const behind = props.behind && !dead;
		return import_react.createElement("button", {
			type: "button",
			className: `superworker-mnode ${edgeOf(node)}${dead ? " is-dead" : ""}${props.lit ? " is-lit" : ""}${!props.lit && props.ahead ? " is-ahead" : ""}${behind ? " is-behind" : ""}${unassigned ? " is-unassigned" : ""}`,
			"data-id": node.id,
			style: {
				left: `${String(props.point.x)}px`,
				top: `${String(props.point.y)}px`
			},
			title: props.focused && canGo ? `${hover} · ${t("map.card.go")}` : hover,
			"aria-label": t("map.card.aria", { node: name }),
			onClick: (event) => {
				if (!keyboardFocused(event.currentTarget) && props.pointerDown.current) {
					props.onSpotCycle(null);
					props.pointerDown.current = false;
				}
				props.onPress();
			},
			onMouseDown: () => {
				props.pointerDown.current = true;
			},
			onFocus: hand ? (event) => {
				if (keyboardFocused(event.currentTarget) || !props.pointerDown.current) props.onSpotCycle(owners[0] ?? null);
			} : void 0,
			onBlur: hand ? () => props.onSpotCycle(null) : void 0
		}, import_react.createElement("span", { className: "superworker-mtitle" }, nodeName(node)), import_react.createElement("span", { className: "superworker-mmeta" }, node.running ? dead ? import_react.createElement(StrandedMark, {
			cycleId: props.dead,
			nodeId: node.id
		}) : import_react.createElement("span", {
			className: "superworker-state is-run",
			title: runningTitle(t, node)
		}) : null, hand ? import_react.createElement("span", {
			className: "superworker-mtag",
			onMouseEnter: () => props.onSpotCycle(owners[0] ?? null),
			onMouseLeave: () => props.onSpotCycle(null),
			onClick: (event) => {
				event.stopPropagation();
				props.onPickCycle(owners[0] ?? null);
			}
		}, owners.join("·")) : null, node.insertedBy === void 0 ? null : import_react.createElement("span", { className: "superworker-mtag" }, sourceWord(t, node.insertedBy)), node.gate !== null ? import_react.createElement("span", { className: "superworker-gate" }, gateWord(t, node.gate)) : node.checkpointAhead ? import_react.createElement("span", { className: "superworker-gate is-quiet" }, t("gate.checkpoint")) : null, import_react.createElement("span", { className: "superworker-mtime superworker-num" }, moment === null ? "" : stampOf(t, node, props.at))));
	}
	function edgeOf(node) {
		const bucket = bucketOf(node);
		return bucket === "run" ? "is-run" : bucket === "done" ? "is-done" : bucket === "todo" ? "is-todo" : "is-gate";
	}
	//#endregion
	//#region src/client/detail-groups.ts
	function detailGroupsOf(project) {
		const byRank = (nodes) => [...nodes].sort((left, right) => rankOf(left) - rankOf(right));
		const delivered = byDelivery(readMilestones(project));
		const deliveredAt = new Map(delivered.map((milestone) => [milestone.cycleId, milestone.completedAt]));
		const ordered = [...project.cycles.filter((cycle) => cycle.state !== "archived"), ...delivered.flatMap((milestone) => {
			const cycle = project.cycleById[milestone.cycleId];
			return cycle === void 0 ? [] : [cycle];
		})];
		const claimed = new Set();
		for (const cycle of ordered) for (const node of project.nodes) if (belongsTo(node, cycle.id)) claimed.add(node.id);
		const groups = [];
		for (const cycle of ordered) {
			const nodes = byRank(project.nodes.filter((node) => belongsTo(node, cycle.id)));
			if (nodes.length === 0) continue;
			groups.push({
				cycle,
				nodes,
				folded: cycle.state === "archived",
				deliveredAt: deliveredAt.get(cycle.id) ?? null
			});
		}
		const orphans = byRank(project.nodes.filter((node) => !claimed.has(node.id)));
		if (orphans.length > 0) groups.push({
			cycle: null,
			nodes: orphans,
			folded: orphans.every((node) => node.state === "completed"),
			deliveredAt: null
		});
		return groups;
	}
	//#endregion
	//#region src/client/detail.tsx
	const HELD_GROUPS = [
		{
			key: "shelved",
			word: NODE_WORDS.shelved,
			bucket: "shelved"
		},
		{
			key: "run",
			word: "state.running",
			bucket: "run"
		},
		{
			key: "ready",
			word: "state.ready",
			bucket: "todo"
		}
	];
	function DetailBody(props) {
		const t = useT();
		const { project } = props;
		const groups = import_react.useMemo(() => project === null ? [] : detailGroupsOf(project), [project]);
		return import_react.createElement("div", {
			className: "superworker-scroll",
			role: "region",
			"aria-label": t("view.nodes"),
			tabIndex: 0,
			hidden: props.hidden
		}, project === null ? null : groups.map((group) => import_react.createElement(DetailSection, {
			key: group.cycle === null ? "unassigned" : group.cycle.id,
			group,
			at: project.at,
			go: props.go,
			stranded: props.stranded,
			openingNode: props.openingNode,
			onOpenNode: props.onOpenNode,
			onTopology: props.onTopology
		})));
	}
	function DetailSection(props) {
		const t = useT();
		const { group } = props;
		const [folded, setFolded] = import_react.useState(group.folded);
		const cycle = group.cycle;
		const name = cycle === null ? t("board.unassigned.aria") : lineName(cycle.title, cycle.id);
		const count = folded ? import_react.createElement("span", { className: "superworker-rowcount" }, import_react.createElement("b", { className: "superworker-num" }, group.nodes.length), unit(t, "detail.folded.cells.one", "detail.folded.cells.other", group.nodes.length)) : null;
		const delivered = group.deliveredAt === null ? null : import_react.createElement("span", { className: "superworker-num" }, timeOf(t, group.deliveredAt, props.at));
		return import_react.createElement(FoldSection, {
			folded,
			onToggle: () => setFolded((value) => !value),
			title: name,
			figs: count === null && delivered === null ? null : import_react.createElement(import_react.Fragment, null, count, delivered),
			aside: cycle === null ? null : import_react.createElement("button", {
				type: "button",
				className: "superworker-mini superworker-detail-map",
				"aria-label": `${t("detail.map")} ${name}`,
				title: t("detail.map"),
				onClick: () => props.onTopology(cycle.id)
			}, t("detail.map"))
		}, group.nodes.map((node) => import_react.createElement(Row$1, {
			key: node.id,
			node,
			at: props.at,
			go: props.go,
			stranded: props.stranded,
			openingNode: props.openingNode,
			onOpenNode: props.onOpenNode
		})));
	}
	function Row$1(props) {
		const t = useT();
		const { node, at } = props;
		const target = props.go === null ? null : props.go.targetOf(node);
		const cycle = dispatchCycleOf(node);
		const owners = ownersOf(node);
		const moment = node.stampAt;
		const inserted = node.insertedBy === void 0 ? null : sourceWord(t, node.insertedBy);
		const gate = node.gate !== null && node.gate.kind !== "shelved" ? {
			word: gateWord(t, node.gate),
			quiet: node.state === "todo"
		} : node.gate === null && node.checkpointAhead ? {
			word: t("gate.checkpoint"),
			quiet: true
		} : null;
		const press = useRowPress({
			admitted: target !== null,
			press: () => {
				if (target !== null) props.go?.open(target);
			}
		});
		return import_react.createElement(CellRow, {
			id: node.id,
			extra: bucketOf(node) === "todo" ? " is-todo" : "",
			mark: import_react.createElement(StateMark, {
				node,
				at,
				dead: props.stranded[node.id] ?? null
			}),
			name: nodeName(node),
			hover: nodeHover(node),
			title: rowTitle(t, node, at, target !== null),
			press
		}, moment === null ? null : import_react.createElement("span", { className: "superworker-rowtime superworker-num" }, stampOf(t, node, at)), inserted === null ? null : import_react.createElement("span", { className: "superworker-mtag" }, inserted), owners.length === 0 ? null : import_react.createElement("span", { className: "superworker-mtag" }, owners.join("·")), gate === null ? null : import_react.createElement("span", { className: `superworker-gate${gate.quiet ? " is-quiet" : ""}` }, gate.word), import_react.createElement(DepsChip, { node }), node.ready && cycle !== null ? import_react.createElement("button", {
			type: "button",
			className: "superworker-mini",
			disabled: props.openingNode === node.id,
			onClick: (event) => {
				event.stopPropagation();
				props.onOpenNode(node.id, cycle);
			}
		}, t("node.open")) : null);
	}
	//#endregion
	//#region src/client/milestones.tsx
	const MAJOR_BATCH = 10;
	function MilestonesBody(props) {
		const t = useT();
		const reading = import_react.useMemo(() => readAchievements(props.project), [props.project]);
		if (reading.milestones.length === 0) return import_react.createElement("div", {
			className: "superworker-scroll",
			role: "region",
			"aria-label": t("milestones.list.aria"),
			tabIndex: 0,
			hidden: props.hidden
		}, import_react.createElement("p", { className: "superworker-innone" }, t("milestones.empty")));
		return import_react.createElement("div", {
			className: "superworker-scroll",
			role: "region",
			"aria-label": t("milestones.list.aria"),
			tabIndex: 0,
			hidden: props.hidden
		}, import_react.createElement("div", { className: "superworker-ach" }, import_react.createElement(AchievementPlate, { reading }), import_react.createElement("div", { className: "superworker-chron" }, reading.milestones.map((milestone) => import_react.createElement(MilestoneEntry, {
			key: milestone.cycleId,
			milestone,
			project: props.project,
			go: props.go,
			onTopology: props.onTopology
		})))));
	}
	function AchievementPlate(props) {
		const t = useT();
		const { reading } = props;
		const wholeRecord = reading.measuredCells === reading.nodes;
		return import_react.createElement("div", { className: "superworker-plate" }, import_react.createElement("span", { className: "superworker-plate-cell" }, import_react.createElement("b", { className: "superworker-num" }, String(reading.achievements)), import_react.createElement("span", { className: "superworker-plate-unit" }, unit(t, "milestones.plate.achievements.one", "milestones.plate.achievements.other", reading.achievements))), import_react.createElement("i", {
			className: "superworker-plate-sep",
			"aria-hidden": "true"
		}), import_react.createElement("span", { className: "superworker-plate-cell" }, import_react.createElement("b", { className: "superworker-num" }, String(reading.nodes)), import_react.createElement("span", { className: "superworker-plate-unit" }, unit(t, "milestones.nodes.one", "milestones.nodes.other", reading.nodes))), reading.seconds === null ? null : import_react.createElement(import_react.Fragment, null, import_react.createElement("i", {
			className: "superworker-plate-sep",
			"aria-hidden": "true"
		}), import_react.createElement("span", { className: "superworker-plate-cell" }, import_react.createElement("b", { className: "superworker-num" }, elapsedOf(t, reading.seconds)), import_react.createElement("span", { className: "superworker-plate-unit" }, wholeRecord ? t("milestones.plate.seconds") : t("milestones.plate.seconds.measured", { nodes: String(reading.measuredCells) })))));
	}
	function MilestoneEntry(props) {
		const t = useT();
		const { milestone, project } = props;
		const [folded, setFolded] = import_react.useState(true);
		const major = milestone.count >= MAJOR_BATCH;
		const topology = t("milestones.topology");
		return import_react.createElement("section", {
			className: `superworker-chron-entry${major ? " is-major" : ""}${folded ? " is-folded" : ""}`,
			"data-cycle": milestone.cycleId
		}, import_react.createElement("i", {
			className: "superworker-chron-dot",
			"aria-hidden": "true"
		}), import_react.createElement("div", { className: "superworker-chron-head" }, import_react.createElement("button", {
			type: "button",
			className: "superworker-chron-toggle",
			"aria-expanded": !folded,
			onClick: () => setFolded((value) => !value)
		}, import_react.createElement("span", { className: "superworker-chron-left" }, import_react.createElement("span", { className: "superworker-chron-date" }, milestone.completedAt === null ? null : import_react.createElement("span", { className: "superworker-num" }, timeOf(t, milestone.completedAt, project.at))), import_react.createElement("span", { className: "superworker-chron-title" }, lineName(milestone.title, milestone.cycleId))), import_react.createElement("span", { className: "superworker-chron-right" }, import_react.createElement("span", { className: "superworker-chron-nodes" }, import_react.createElement("b", { className: "superworker-num" }, String(milestone.count)), import_react.createElement("span", { className: "superworker-chron-unit" }, unit(t, "milestones.nodes.one", "milestones.nodes.other", milestone.count))), milestone.seconds === null ? null : import_react.createElement("span", { className: "superworker-chron-dur superworker-num" }, elapsedOf(t, milestone.seconds)))), import_react.createElement("button", {
			type: "button",
			className: "superworker-mini superworker-chron-topo",
			"aria-label": `${topology} ${lineName(milestone.title, milestone.cycleId)}`,
			title: topology,
			onClick: () => props.onTopology(milestone.cycleId)
		}, import_react.createElement("svg", {
			viewBox: "0 0 16 16",
			width: "11",
			height: "11",
			"aria-hidden": "true",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.3"
		}, import_react.createElement("rect", {
			x: "1.8",
			y: "3.2",
			width: "4",
			height: "4",
			rx: "1"
		}), import_react.createElement("rect", {
			x: "10.2",
			y: "1.8",
			width: "4",
			height: "4",
			rx: "1"
		}), import_react.createElement("rect", {
			x: "10.2",
			y: "10.2",
			width: "4",
			height: "4",
			rx: "1"
		}), import_react.createElement("path", { d: "M5.8 5.2h4.4M5.8 5.2c2.4 0 2.4 7 4.4 7" })), topology)), import_react.createElement("div", { className: "superworker-chron-body" }, import_react.createElement("div", { className: "superworker-chron-cells" }, import_react.createElement("div", { className: "superworker-chron-rows" }, milestone.nodeIds.map((id) => {
			const node = project.nodeById[id];
			if (node === void 0) return null;
			return import_react.createElement(MilestoneRow, {
				key: id,
				node,
				at: project.at,
				go: props.go
			});
		})))));
	}
	function MilestoneRow(props) {
		const t = useT();
		const { node } = props;
		const target = props.go === null ? null : props.go.targetOf(node);
		const press = useRowPress({
			admitted: target !== null,
			press: () => {
				if (target !== null) props.go?.open(target);
			}
		});
		return import_react.createElement(CellRow, {
			id: node.id,
			mark: import_react.createElement(StateMark, {
				node,
				at: props.at
			}),
			name: nodeName(node),
			hover: nodeHover(node),
			title: rowTitle(t, node, props.at, target !== null),
			press
		}, node.completedAt === null ? null : import_react.createElement("span", { className: "superworker-rowtime superworker-num" }, timeOf(t, node.completedAt, props.at)), node.insertedBy === void 0 ? null : import_react.createElement("span", { className: "superworker-mtag" }, sourceWord(t, node.insertedBy)));
	}
	//#endregion
	//#region src/client/board.tsx
	const MODE_WORDS = {
		map: "board.mode.map",
		milestones: "board.mode.milestones",
		detail: "board.mode.detail"
	};
	function BoardPane(props) {
		const t = useT();
		const [scope, setScope] = import_react.useState(null);
		const [spotlight, setSpotlight] = import_react.useState(null);
		const pickLens = import_react.useCallback((lens) => {
			setScope(null);
			props.onLens(lens);
		}, [props.onLens]);
		const pickCycle = import_react.useCallback((cycleId) => setScope(cycleId), []);
		const project = props.project;
		const [appliedJump, setAppliedJump] = import_react.useState(null);
		if (props.jump !== null && props.jump !== appliedJump) {
			setAppliedJump(props.jump);
			if (props.jump.kind === "cycle") setScope(props.jump.id);
			else {
				const asked = project?.nodeById[props.jump.id];
				setScope(asked === void 0 ? null : ownersOf(asked)[0] ?? null);
			}
		}
		const live = scope === null || project === null ? null : project.cycles.some((cycle) => cycle.id === scope) ? scope : null;
		const unassigned = project?.unassigned ?? [];
		const held = project === null ? [] : HELD_GROUPS.map((group) => ({
			group,
			n: nodesOf(group.key, null, project).length
		})).filter((one) => one.n > 0);
		return import_react.createElement(PaneFrame, {
			id: "nodes",
			active: props.active,
			noNodes: props.noNodes,
			className: "superworker-board"
		}, unassigned.length === 0 ? null : import_react.createElement("section", {
			className: "superworker-unassigned",
			"aria-label": t("board.unassigned.aria")
		}, import_react.createElement("span", { className: "superworker-unassigned-figs" }, import_react.createElement("b", { className: "superworker-num" }, String(unassigned.length)), t("board.unassigned.word")), import_react.createElement("button", {
			type: "button",
			className: "superworker-mini",
			disabled: props.consulting,
			onClick: props.onConsultUnassigned
		}, t("board.unassigned.hand"))), import_react.createElement("section", { className: "superworker-band is-board" }, import_react.createElement("div", {
			className: "superworker-seg",
			role: "group",
			"aria-label": t("board.mode.aria")
		}, NODE_MODES.map((mode) => import_react.createElement("button", {
			key: mode,
			type: "button",
			className: "superworker-segbtn",
			id: `node-mode-${mode}`,
			"aria-pressed": props.mode === mode,
			onClick: () => props.onMode(mode)
		}, t(MODE_WORDS[mode])))), import_react.createElement("div", { className: "superworker-count" }, held.map((one) => import_react.createElement("span", {
			key: one.group.key,
			className: "superworker-pill"
		}, import_react.createElement(BucketMark, { bucket: one.group.bucket }), import_react.createElement("b", { className: "superworker-num" }, String(one.n)), t(one.group.word))))), import_react.createElement(MapBody, {
			active: props.active && props.mode === "map",
			hidden: props.mode !== "map",
			project,
			go: props.go,
			stranded: props.stranded,
			onRefresh: props.onRefresh,
			lens: props.lens,
			scope: live,
			onLens: pickLens,
			onFocusCycle: pickCycle,
			spotlight,
			onSpotlight: setSpotlight,
			focusJump: props.jump
		}), project === null ? null : import_react.createElement(MilestonesBody, {
			project,
			go: props.go,
			hidden: props.mode !== "milestones",
			onTopology: props.onTopology
		}), import_react.createElement(DetailBody, {
			project,
			hidden: props.mode !== "detail",
			go: props.go,
			stranded: props.stranded,
			openingNode: props.openingNode,
			onOpenNode: props.onOpenNode,
			onTopology: props.onTopology
		}));
	}
	//#endregion
	//#region src/client/token-footprint.ts
	const TOKEN_LEVEL_KEYS = {
		1: "settings.token.level.1",
		2: "settings.token.level.2",
		3: "settings.token.level.3",
		4: "settings.token.level.4",
		5: "settings.token.level.5"
	};
	function roundWeight(raw) {
		if (raw === void 0 || raw === "0") return 0;
		if (raw === "unlimited") return 3;
		const parsed = Number(raw);
		if (!Number.isFinite(parsed) || parsed <= 0) return 0;
		if (parsed === 1) return 1;
		if (parsed === 2) return 2;
		return 3;
	}
	function estimateTokenFootprint(disabledPlugins, entries) {
		const disabled = new Set(disabledPlugins);
		let score = 0;
		score += roundWeight(entries["node_review_rounds"]?.value);
		if (!disabled.has("instruction")) score += .5;
		if (!disabled.has("review")) {
			if (entries["review_auto"]?.value === "on") score += entries["max_review_rounds"]?.value === "1" ? 2 : 3;
			else score += .5;
		}
		if (entries["code"] === void 0 || entries["code"].value === "on") {
			if (entries["doc_sync"]?.value === "on") score += .5;
			if (entries["test_tier"]?.value === "full") score += .5;
			if (!disabled.has("issue")) score += entries["issue_pool"]?.value === "on" ? 2 : .5;
			if (!disabled.has("file-split")) score += entries["file_split"]?.value === "on" ? 1.5 : .5;
			if (!disabled.has("test-audit")) score += entries["test_audit"]?.value === "on" ? 2 : .5;
		}
		const pct = Math.min(100, Math.round(8 + score / 12.5 * 92));
		let level = 5;
		if (pct <= 22) level = 1;
		else if (pct <= 38) level = 2;
		else if (pct <= 58) level = 3;
		else if (pct <= 78) level = 4;
		return {
			pct,
			level
		};
	}
	//#endregion
	//#region src/client/config.tsx
	const SCOPES = ["project", "line"];
	const CFG_WIDTH_STEP = 24;
	const CFG_WIDTH_BIG = 48;
	const LINE_STATE_WORDS = {
		running: "config.line.state.running",
		waiting: "config.line.state.waiting",
		paused: "config.line.state.paused",
		archived: "config.line.state.archived",
		idle: "config.line.state.idle"
	};
	function ConfigPane(props) {
		const { port, sessionId, workspaceRoot, noNodes, active, cycles, disabledPlugins = [], width, onWidth, onWidthCommit } = props;
		const t = useT();
		const [load, setLoad] = import_react.useState({ phase: "loading" });
		const [scope, setScope] = import_react.useState("project");
		const [tick, setTick] = import_react.useState(0);
		const [picked, setPicked] = import_react.useState(null);
		const line = picked !== null && cycles.some((one) => one.id === picked) ? picked : (cycles.find((one) => one.state === "running") ?? cycles.find((one) => one.state === "waiting") ?? cycles[cycles.length - 1])?.id ?? null;
		const scopeNow = cycles.length > 0 ? scope : "project";
		const said = import_react.useRef(null);
		const speak = import_react.useRef(props.onNote);
		import_react.useEffect(() => {
			speak.current = props.onNote;
		}, [props.onNote]);
		const note = import_react.useCallback((next) => {
			speak.current(next);
		}, []);
		const [lineLoad, setLineLoad] = import_react.useState(null);
		const readInto = import_react.useCallback((read, land) => {
			let live = true;
			read().then((reading) => {
				if (!live) return;
				land({
					phase: "ok",
					reading
				});
				if (reading.ok) {
					const held = said.current;
					if (held !== null && held.who === "read") {
						said.current = null;
						note((line) => line === held.note ? null : line);
					}
				} else {
					said.current = {
						who: "read",
						note: {
							kind: "failure",
							failure: reading.refusal ?? { code: "config-unreadable" }
						}
					};
					note(said.current.note);
				}
			}, (error) => {
				if (!live) return;
				land({
					phase: "failed",
					failure: failureOf(error)
				});
			});
			return () => {
				live = false;
			};
		}, [note]);
		import_react.useEffect(() => {
			if (noNodes || !active || sessionId.length === 0) return void 0;
			return readInto(() => port.readConfig(sessionId, workspaceRoot), setLoad);
		}, [
			noNodes,
			active,
			sessionId,
			workspaceRoot,
			port,
			tick,
			readInto
		]);
		import_react.useEffect(() => {
			if (noNodes || !active || sessionId.length === 0 || scopeNow !== "line" || line === null) return void 0;
			return readInto(() => port.readLineConfig(sessionId, workspaceRoot, line), (next) => setLineLoad({
				line,
				load: next
			}));
		}, [
			noNodes,
			active,
			sessionId,
			workspaceRoot,
			port,
			scopeNow,
			line,
			tick,
			readInto
		]);
		const afterWrite = import_react.useCallback((left) => {
			if (left === null) {
				const held = said.current;
				said.current = null;
				if (held !== null) note((line) => line === held.note ? null : line);
				return;
			}
			said.current = left.kind === "failure" ? {
				who: "write",
				note: left
			} : null;
			note(left);
		}, [note]);
		const send = import_react.useCallback((write) => {
			writeToNote(write, {
				note: afterWrite,
				after: () => {
					setTick((round) => round + 1);
				}
			});
		}, [afterWrite]);
		const writeProject = import_react.useCallback((key, next) => {
			send(() => next === null ? port.unsetConfig(sessionId, workspaceRoot, key) : port.setConfig(sessionId, workspaceRoot, key, next));
		}, [
			port,
			sessionId,
			workspaceRoot,
			send
		]);
		const writeLine = import_react.useCallback((key, value) => {
			if (line === null) return;
			send(() => value === null ? port.unsetLineConfig(sessionId, workspaceRoot, line, key) : port.setLineConfig(sessionId, workspaceRoot, line, key, value));
		}, [
			port,
			sessionId,
			workspaceRoot,
			line,
			send
		]);
		const reading = load.phase === "ok" && load.reading.ok ? load.reading : null;
		const lineReading = lineLoad !== null && lineLoad.line === line && lineLoad.load.phase === "ok" && lineLoad.load.reading.ok ? lineLoad.load.reading : null;
		const page = scopeNow === "line" ? lineReading === null ? null : configPageOf("line", lineReading.entries) : reading === null ? null : configPageOf("project", reading.entries);
		const entries = scopeNow === "line" ? lineReading?.entries ?? {} : reading?.entries ?? {};
		const globalEntries = scopeNow === "project" ? reading?.globalEntries : void 0;
		const routes = scopeNow === "line" ? lineReading?.routes ?? [] : reading?.routes ?? [];
		const write = scopeNow === "line" ? writeLine : writeProject;
		const held = cycles.find((one) => one.id === line) ?? null;
		const standing = scopeNow === "project" && reading !== null && reading.ok ? reading.preset ?? null : null;
		const notice = standing === null ? null : presetStandingWords(t, standing);
		const canComplete = standing !== null && !standing.configUnreadable && standing.missingCode;
		const completeStarter = import_react.useCallback(() => {
			if (standing === null || standing.configUnreadable || !standing.missingCode) return;
			send(() => port.backfillProjectPreset(sessionId, workspaceRoot, standing.globalPreset ?? "custom"));
		}, [
			standing,
			port,
			sessionId,
			workspaceRoot,
			send
		]);
		return import_react.createElement(PaneFrame, {
			id: "config",
			active,
			noNodes,
			fill: true,
			ariaLabel: t("common.settings")
		}, reading === null ? null : import_react.createElement("div", { className: "superworker-cfgstage" }, import_react.createElement(ConfigGrip, {
			side: "left",
			width,
			onWidth,
			onWidthCommit
		}), import_react.createElement("div", {
			className: "superworker-cfg",
			style: { ["--superworker-cfg-w"]: `${String(width)}px` }
		}, import_react.createElement("div", { className: "superworker-cfgband" }, import_react.createElement("div", { className: "superworker-cfgband-top" }, cycles.length === 0 ? import_react.createElement("span", { className: "superworker-cfgscope" }, t(SCOPE_WORDS.project)) : import_react.createElement("div", {
			className: "superworker-seg",
			role: "group",
			"aria-label": t("config.scope.aria")
		}, SCOPES.map((one) => import_react.createElement("button", {
			key: one,
			type: "button",
			className: "superworker-segbtn",
			"aria-pressed": scopeNow === one,
			onClick: () => setScope(one)
		}, t(SCOPE_WORDS[one])))), scopeNow === "line" && held !== null ? import_react.createElement(LinePicker, {
			cycles,
			line,
			onPick: setPicked
		}) : null, import_react.createElement("code", { className: "superworker-cfgband-path" }, scopeNow === "line" ? "state.json · policies" : ".superworker/config.json")), page === null ? null : import_react.createElement(ConfigTokenRow, {
			disabledPlugins,
			entries
		})), import_react.createElement("div", {
			className: "superworker-cfgpage",
			role: "region",
			"aria-label": t("common.settings"),
			tabIndex: 0
		}, page === null ? null : import_react.createElement(import_react.Fragment, null, notice === null ? null : import_react.createElement("div", { className: "superworker-cfgnotice" }, import_react.createElement("span", null, notice.said), canComplete ? import_react.createElement("button", {
			type: "button",
			className: "superworker-cfgpreset",
			onClick: completeStarter
		}, notice.complete) : null), page.common.length > 0 ? import_react.createElement(Section, {
			block: "common",
			title: t(scopeNow === "line" ? "config.section.line.common" : "config.section.common"),
			rows: page.common,
			entries,
			globalEntries,
			routes,
			revision: tick,
			scope: scopeNow,
			write
		}) : null, import_react.createElement(ModulesSection, {
			page,
			entries,
			globalEntries,
			routes,
			revision: tick,
			scope: scopeNow,
			write
		})))), import_react.createElement(ConfigGrip, {
			side: "right",
			width,
			onWidth,
			onWidthCommit
		})));
	}
	function ConfigTokenRow(props) {
		const t = useT();
		const footprint = estimateTokenFootprint(props.disabledPlugins, props.entries);
		const fillStyle = { "--superworker-token-pct": `${footprint.pct}%` };
		return import_react.createElement("div", {
			className: "superworker-cfgband-token",
			"data-level": String(footprint.level),
			role: "status",
			"aria-label": t("settings.token.label")
		}, import_react.createElement("span", { className: "superworker-cfgband-token-label" }, t("settings.token.label")), import_react.createElement("div", {
			className: "superworker-cfgband-token-track",
			"aria-hidden": "true"
		}, import_react.createElement("div", {
			className: "superworker-cfgband-token-fill",
			style: fillStyle
		}), import_react.createElement("div", { className: "superworker-cfgband-token-ticks" }, import_react.createElement("span", { className: "superworker-cfgband-token-tick is-t1" }), import_react.createElement("span", { className: "superworker-cfgband-token-tick is-t2" }), import_react.createElement("span", { className: "superworker-cfgband-token-tick is-t3" }), import_react.createElement("span", { className: "superworker-cfgband-token-tick is-t4" }))), import_react.createElement("span", { className: "superworker-cfgband-token-level" }, t(TOKEN_LEVEL_KEYS[footprint.level])));
	}
	function ConfigGrip(props) {
		const t = useT();
		const out = props.side === "left" ? -1 : 1;
		return import_react.createElement(Grip, {
			label: t("config.grip.aria"),
			value: props.width,
			min: 480,
			max: CONFIG_WIDTH_MAX,
			clamp: clampConfigWidth,
			dragGain: out * 2,
			keyGain: out,
			step: CFG_WIDTH_STEP,
			bigStep: CFG_WIDTH_BIG,
			onChange: props.onWidth,
			onCommit: props.onWidthCommit,
			resetTo: 920
		});
	}
	function Section(props) {
		return import_react.createElement("section", {
			className: "superworker-cfgsec",
			"data-block": props.block
		}, import_react.createElement("header", { className: "superworker-cfgsechead" }, import_react.createElement("h2", { className: "superworker-cfgsecname" }, props.title), import_react.createElement("span", {
			className: "superworker-cfgserule",
			"aria-hidden": "true"
		})), import_react.createElement("div", { className: "superworker-cfgrows" }, props.rows.map((row) => import_react.createElement(Row, {
			key: row.key,
			row,
			entry: props.entries[row.key],
			globalEntry: props.globalEntries?.[row.key],
			routes: props.routes,
			revision: props.revision,
			idPrefix: "cfg-note",
			scope: props.scope,
			write: props.write
		}))));
	}
	function countOverriddenKeys(keys, entries, scope, globalEntries) {
		let count = 0;
		for (const key of keys) if (overriddenOn(entries[key], scope, globalEntries?.[key])) count += 1;
		return count;
	}
	function ModuleChevron() {
		return import_react.createElement("svg", {
			className: "superworker-cfgmod-chevron",
			viewBox: "0 0 16 16",
			"aria-hidden": "true"
		}, import_react.createElement("path", { d: "M6 4l4 4-4 4" }));
	}
	function ModuleCard(props) {
		const t = useT();
		const [expanded, setExpanded] = import_react.useState(false);
		const bodyId = import_react.useId();
		const isOpen = expanded && props.canExpand;
		const onHeadClick = (event) => {
			if (!props.canExpand) return;
			const target = event.target;
			if (target !== null && target.closest("button, input, select, a, label") !== null) return;
			setExpanded((open) => !open);
		};
		return import_react.createElement("div", {
			className: `superworker-cfgmod${isOpen ? " is-open" : ""}${!props.canExpand ? " is-collapsed-locked" : ""}`,
			"data-block": props.block
		}, import_react.createElement("div", {
			className: `superworker-cfgmod-head${props.canExpand ? " is-clickable" : ""}`,
			onClick: onHeadClick
		}, import_react.createElement("button", {
			type: "button",
			className: "superworker-cfgmod-chevbtn",
			"aria-expanded": props.canExpand ? isOpen : void 0,
			"aria-controls": props.canExpand ? bodyId : void 0,
			"aria-label": props.title,
			disabled: !props.canExpand,
			onClick: () => {
				if (props.canExpand) setExpanded((open) => !open);
			}
		}, import_react.createElement(ModuleChevron, null)), import_react.createElement("div", { className: "superworker-cfgmod-title" }, import_react.createElement("span", { className: "superworker-cfgadvname" }, props.title), import_react.createElement("span", { className: "superworker-cfgadvcaption" }, props.desc)), import_react.createElement("div", { className: "superworker-cfgmod-end" }, props.overrideCount !== void 0 && props.overrideCount > 0 ? import_react.createElement("span", { className: "superworker-cfgmod-override-pill" }, t("config.section.line.overridden", { count: String(props.overrideCount) })) : null, props.rightControl)), isOpen && props.children !== void 0 ? import_react.createElement("div", {
			className: "superworker-cfgmod-body",
			id: bodyId
		}, props.children) : null);
	}
	function PluginPairRows(props) {
		const { switchRow, limitRow } = props.pair;
		const switchEntry = props.entries[switchRow.key];
		const showInlineLimit = limitRow !== null && switchEntry?.value === "on";
		return import_react.createElement("div", { className: "superworker-cfgmod-pair" }, import_react.createElement(Row, {
			row: switchRow,
			entry: switchEntry,
			globalEntry: props.globalEntries?.[switchRow.key],
			routes: props.routes,
			revision: props.revision,
			idPrefix: "cfg-note",
			scope: props.scope,
			write: props.write
		}), showInlineLimit ? import_react.createElement("div", { className: "superworker-cfgmod-inline-sub" }, import_react.createElement(Row, {
			row: limitRow,
			entry: props.entries[limitRow.key],
			globalEntry: props.globalEntries?.[limitRow.key],
			routes: props.routes,
			revision: props.revision,
			idPrefix: "cfg-note",
			scope: props.scope,
			write: props.write
		})) : null);
	}
	function ModulesSection(props) {
		const t = useT();
		const { modules } = props.page;
		const hasKit = modules.kitSwitch !== null || modules.kitKnobs.length > 0 || modules.kitPlugins.length > 0;
		const hasReview = modules.reviewRows.length > 0 || modules.acceptance !== null;
		const hasGeneral = modules.generalRows.length > 0;
		if (!hasKit && !hasReview && !hasGeneral) return null;
		const kitSwitch = modules.kitSwitch;
		const kitEntry = kitSwitch === null ? void 0 : props.entries[kitSwitch.key];
		const kitOn = kitEntry === void 0 || kitEntry.value === "on";
		const kitOverridden = kitSwitch !== null && overriddenOn(kitEntry, props.scope, props.globalEntries?.[kitSwitch.key]);
		const kitBodyCount = modules.kitKnobs.length + modules.kitPlugins.length;
		const kitKeys = [
			...kitSwitch ? [kitSwitch.key] : [],
			...modules.kitKnobs.map((row) => row.key),
			...modules.kitPlugins.flatMap((pair) => pair.limitRow ? [pair.switchRow.key, pair.limitRow.key] : [pair.switchRow.key])
		];
		const kitOverrideCount = props.scope === "line" ? countOverriddenKeys(kitKeys, props.entries, props.scope, props.globalEntries) : 0;
		const reviewKeys = [...modules.reviewRows.map((row) => row.key), ...modules.acceptance ? modules.acceptance.limitRow ? [modules.acceptance.switchRow.key, modules.acceptance.limitRow.key] : [modules.acceptance.switchRow.key] : []];
		const reviewOverrideCount = props.scope === "line" ? countOverriddenKeys(reviewKeys, props.entries, props.scope, props.globalEntries) : 0;
		const roundsZero = props.entries["node_review_rounds"]?.value === "0";
		return import_react.createElement("section", {
			className: "superworker-cfgsec",
			"data-block": "modules"
		}, import_react.createElement("header", { className: "superworker-cfgsechead" }, import_react.createElement("h2", { className: "superworker-cfgsecname" }, t(props.scope === "line" ? "config.section.line.modules" : "config.section.modules")), import_react.createElement("span", {
			className: "superworker-cfgserule",
			"aria-hidden": "true"
		})), import_react.createElement("div", { className: "superworker-cfgmods" }, hasKit ? import_react.createElement(ModuleCard, {
			block: "kit",
			title: t("config.section.kit"),
			desc: t("config.section.kit.desc"),
			canExpand: kitOn && kitBodyCount > 0,
			overrideCount: kitOverrideCount,
			rightControl: kitSwitch === null ? void 0 : import_react.createElement("div", { className: "superworker-cfgmod-kitctrl" }, kitOverridden ? import_react.createElement("button", {
				type: "button",
				className: "superworker-cfgreset",
				onClick: () => props.write(kitSwitch.key, null)
			}, t(props.scope === "project" ? "config.action.reset" : "config.action.inherit")) : null, import_react.createElement(Toggle, {
				row: kitSwitch,
				entry: kitEntry,
				noteId: `cfg-note-${kitSwitch.key}`,
				write: props.write
			}))
		}, modules.kitKnobs.length > 0 ? import_react.createElement("div", { className: "superworker-cfgrows" }, modules.kitKnobs.map((row) => import_react.createElement(Row, {
			key: row.key,
			row,
			entry: props.entries[row.key],
			globalEntry: props.globalEntries?.[row.key],
			routes: props.routes,
			revision: props.revision,
			idPrefix: "cfg-note",
			scope: props.scope,
			write: props.write
		}))) : null, modules.kitPlugins.map((pair) => import_react.createElement(PluginPairRows, {
			key: pair.switchRow.key,
			pair,
			entries: props.entries,
			globalEntries: props.globalEntries,
			routes: props.routes,
			revision: props.revision,
			scope: props.scope,
			write: props.write
		}))) : null, hasReview ? import_react.createElement(ModuleCard, {
			block: "review",
			title: t("config.section.node-review"),
			desc: t("config.section.node-review.desc"),
			canExpand: true,
			overrideCount: reviewOverrideCount
		}, modules.reviewRows.length > 0 ? import_react.createElement("div", { className: "superworker-cfgrows" }, modules.reviewRows.map((row) => import_react.createElement(Row, {
			key: row.key,
			row,
			entry: props.entries[row.key],
			globalEntry: props.globalEntries?.[row.key],
			routes: props.routes,
			revision: props.revision,
			idPrefix: "cfg-note",
			scope: props.scope,
			dimmed: row.key === "on_review_limit" && roundsZero,
			write: props.write
		}))) : null, modules.acceptance === null ? null : import_react.createElement(PluginPairRows, {
			pair: modules.acceptance,
			entries: props.entries,
			globalEntries: props.globalEntries,
			routes: props.routes,
			revision: props.revision,
			scope: props.scope,
			write: props.write
		})) : null, hasGeneral ? import_react.createElement(ModuleCard, {
			block: "general",
			title: t("config.section.general"),
			desc: t("config.section.general.desc"),
			canExpand: true
		}, import_react.createElement("div", { className: "superworker-cfgrows" }, modules.generalRows.map((row) => import_react.createElement(Row, {
			key: row.key,
			row,
			entry: props.entries[row.key],
			globalEntry: props.globalEntries?.[row.key],
			routes: props.routes,
			revision: props.revision,
			idPrefix: "cfg-note",
			scope: props.scope,
			write: props.write
		})))) : null));
	}
	function Row(props) {
		const t = useT();
		const { row, entry, scope } = props;
		const noteId = `${props.idPrefix}-${row.key}`;
		const words = rowWords(t, row);
		const overridden = overriddenOn(entry, scope, props.globalEntry);
		const gate = row.gate;
		const disabled = gate !== void 0 || props.dimmed === true;
		const nameClass = overridden ? " is-override" : "";
		const control = import_react.createElement(import_react.Fragment, null, row.kind === "pick" ? import_react.createElement(Pick, {
			row,
			entry,
			noteId,
			write: props.write
		}) : row.kind === "num" ? import_react.createElement(NumberBox, {
			row,
			entry,
			noteId,
			revision: props.revision,
			scope,
			overridden,
			write: props.write
		}) : row.kind === "toggle" ? import_react.createElement(Toggle, {
			row,
			entry,
			noteId,
			write: props.write
		}) : row.kind === "model" && props.routes.length > 0 ? import_react.createElement(ModelPick, {
			row,
			entry,
			routes: props.routes,
			noteId,
			scope,
			overridden,
			write: props.write
		}) : import_react.createElement(TextBox, {
			row,
			entry,
			noteId,
			revision: props.revision,
			overridden,
			write: props.write
		}));
		return import_react.createElement("div", {
			className: `superworker-cfgrow${disabled ? " is-gated" : ""}`,
			"data-key": row.key,
			"data-override": overridden ? "" : void 0
		}, import_react.createElement("div", { className: "superworker-cfgrowname" }, import_react.createElement("span", { className: "superworker-cfgrowlabel" }, import_react.createElement("span", {
			className: `superworker-setlabel${nameClass}`,
			title: row.name === null ? void 0 : row.key
		}, words.name), gate === void 0 ? null : import_react.createElement("span", { className: "superworker-cfgrownote" }, t("config.dep.hint", { knob: gate.knob }))), import_react.createElement("span", {
			className: "superworker-setcaption",
			id: noteId
		}, words.caption)), import_react.createElement("div", { className: "superworker-cfgrowvalue" }, overridden ? import_react.createElement("button", {
			type: "button",
			className: "superworker-cfgreset",
			onClick: () => props.write(row.key, null)
		}, t(scope === "project" ? "config.action.reset" : "config.action.inherit")) : null, !disabled ? control : import_react.createElement("fieldset", {
			className: "superworker-cfggate",
			disabled: true
		}, control)));
	}
	function Pick(props) {
		const t = useT();
		const pick = pickState(props.entry, props.row.options ?? []);
		return import_react.createElement("span", { className: "superworker-pick" }, import_react.createElement("select", {
			"aria-label": rowWords(t, props.row).name,
			"aria-describedby": props.noteId,
			value: pick.value,
			onChange: (event) => {
				if (event.target.value === pick.value) return;
				props.write(props.row.key, event.target.value);
			}
		}, pick.value === "" ? import_react.createElement("option", {
			value: "",
			hidden: true
		}) : null, (props.row.options ?? []).map((option) => import_react.createElement("option", {
			key: option,
			value: option
		}, localizedConfigOption(t, props.row.key, option))), pick.extra === null ? null : import_react.createElement("option", { value: pick.extra }, pick.extra)));
	}
	function ModelPick(props) {
		const t = useT();
		const held = routeState(props.entry, props.routes);
		const groups = routeGroupsOf(props.routes);
		return import_react.createElement("span", { className: "superworker-pick" }, import_react.createElement("select", {
			"aria-label": rowWords(t, props.row).name,
			"aria-describedby": props.noteId,
			value: held.value,
			onChange: (event) => {
				const next = event.target.value;
				if (next === "") {
					if (props.overridden) props.write(props.row.key, null);
					return;
				}
				if (next === held.value) return;
				props.write(props.row.key, next);
			}
		}, import_react.createElement("option", { value: "" }, t(props.scope === "line" ? "config.model.inherit" : "config.model.host-default")), held.extra === null ? null : import_react.createElement("option", { value: held.extra }, held.extra), groups.map((group) => import_react.createElement("optgroup", {
			key: group.provider,
			label: group.name
		}, group.models.map((model) => import_react.createElement("option", {
			key: model.value,
			value: model.value
		}, model.name))))));
	}
	function NumberBox(props) {
		const t = useT();
		const held = props.entry?.value ?? "";
		const numeric = held.length > 0 && Number.isFinite(Number(held));
		const floor = props.row.min ?? 1;
		if (props.row.modeCount === true) return import_react.createElement(CountModeInput, {
			held,
			floor,
			fixedWord: t(props.row.fixedWord ?? "config.count.fixed"),
			lineInherit: props.scope === "line",
			label: rowWords(t, props.row).name,
			describedBy: props.noteId,
			revision: props.revision,
			write: (value) => {
				if (value === null) {
					if (props.overridden) props.write(props.row.key, null);
					return;
				}
				props.write(props.row.key, value);
			}
		});
		const inherits = props.scope === "line" && props.row.plug !== void 0;
		return import_react.createElement(CommitNumberInput, {
			held,
			unset: !numeric,
			min: floor,
			stepper: !PLAIN_NUM_KEYS.includes(props.row.key),
			placeholder: inherits ? t("config.threshold.inherit") : void 0,
			label: rowWords(t, props.row).name,
			describedBy: props.noteId,
			revision: props.revision,
			onCommit: (typed) => {
				if (typed.length === 0) {
					if (!props.overridden) return false;
					props.write(props.row.key, null);
					return true;
				}
				if (!/^\d+$/u.test(typed)) return false;
				const whole = Number(typed);
				if (!Number.isSafeInteger(whole) || whole < floor) return false;
				const value = String(whole);
				if (value === held) return true;
				props.write(props.row.key, value);
				return true;
			}
		});
	}
	function TextBox(props) {
		const t = useT();
		const held = props.entry?.value ?? "";
		const unset = held.length === 0 || held === "-";
		return import_react.createElement(CommitNumberInput, {
			type: "text",
			spellCheck: false,
			className: "superworker-cfgtext",
			held: unset ? "" : held,
			unset,
			label: rowWords(t, props.row).name,
			describedBy: props.noteId,
			revision: props.revision,
			onCommit: (typed) => {
				if (typed.length === 0) {
					if (unset || !props.overridden) return false;
					props.write(props.row.key, null);
					return true;
				}
				if (typed === held) return true;
				props.write(props.row.key, typed);
				return true;
			}
		});
	}
	function Toggle(props) {
		const t = useT();
		const on = props.entry?.value === "on";
		return import_react.createElement("button", {
			type: "button",
			className: "superworker-cfgswitch",
			role: "switch",
			"aria-checked": on,
			"aria-label": rowWords(t, props.row).name,
			"aria-describedby": props.noteId,
			onClick: () => props.write(props.row.key, on ? "off" : "on")
		}, import_react.createElement("span", { className: "superworker-cfgswthumb" }));
	}
	function LinePicker(props) {
		const t = useT();
		const [open, setOpen] = import_react.useState(false);
		const held = props.cycles.find((one) => one.id === props.line) ?? null;
		const stateClass = held?.state === "running" ? " is-live" : held?.state === "waiting" ? " is-waiting" : "";
		const inPlay = props.cycles.filter((one) => one.state !== "archived");
		const delivered = props.cycles.filter((one) => one.state === "archived");
		const labelled = inPlay.length > 0 && delivered.length > 0;
		const rowsOf = (list, group) => list.map((one) => ({
			id: one.id,
			mark: one.state === "running",
			name: lineName(one.title, one.id),
			hover: lineHover(one.title, one.id),
			group
		}));
		const rows = [...rowsOf(inPlay, labelled ? t("config.line.group.open") : void 0), ...rowsOf(delivered, labelled ? t("config.line.group.archived") : void 0)];
		return import_react.createElement("span", { className: "superworker-cfgline" }, import_react.createElement(LensControl, {
			pillAria: t("config.line.pick.aria"),
			popAria: t("config.line.pick.aria"),
			label: held === null ? "" : lineName(held.title, held.id),
			hover: held === null ? void 0 : lineHover(held.title, held.id),
			open,
			onToggle: () => setOpen((value) => !value),
			anchor: "fixed",
			markTitle: t("state.running"),
			picked: props.line,
			rows,
			onPick: (id) => {
				props.onPick(id);
				setOpen(false);
			}
		}), held === null ? null : import_react.createElement("span", { className: `superworker-linehead-state${stateClass}` }, t(LINE_STATE_WORDS[held.state])));
	}
	//#endregion
	//#region src/client/delete-confirm.tsx
	function DeleteConfirm(props) {
		const t = useT();
		return import_react.createElement(ModalShell, {
			labelId: "ins-del-name",
			name: t("notes.delete.name"),
			onClose: props.onCancel
		}, import_react.createElement("blockquote", { className: "superworker-del-said" }, props.said), import_react.createElement("div", { className: "superworker-del-warn" }, import_react.createElement("p", null, t("notes.delete.warning"))), import_react.createElement("div", { className: "superworker-modal-acts" }, import_react.createElement("button", {
			type: "button",
			className: "superworker-btn",
			onClick: props.onCancel
		}, t("common.cancel")), import_react.createElement("button", {
			type: "button",
			className: "superworker-btn",
			onClick: props.onConfirm
		}, t("common.delete"))));
	}
	//#endregion
	//#region src/client/guide.tsx
	const LEGACY_SEEN_KEY = "dsh-superworker.guide.seen";
	function readLegacyGuideSeen() {
		try {
			const storage = globalThis.localStorage;
			if (storage === void 0 || storage === null) return false;
			return storage.getItem(LEGACY_SEEN_KEY) === "1";
		} catch {
			return false;
		}
	}
	function clearLegacyGuideSeen() {
		try {
			const storage = globalThis.localStorage;
			if (storage === void 0 || storage === null) return;
			storage.removeItem(LEGACY_SEEN_KEY);
		} catch {}
	}
	function GuideDoor(props) {
		const word = useT()("guide.door");
		return import_react.createElement("button", {
			type: "button",
			className: "superworker-gear",
			id: "superworker-guide-door",
			"aria-label": word,
			title: word,
			"aria-pressed": props.active,
			onClick: props.onPress
		}, import_react.createElement("svg", {
			viewBox: "0 0 16 16",
			width: "16",
			height: "16",
			"aria-hidden": "true",
			fill: "none",
			strokeWidth: "1.3"
		}, import_react.createElement("circle", {
			cx: "8",
			cy: "8",
			r: "6.1",
			stroke: "currentColor"
		}), import_react.createElement("path", {
			d: "M6.25 6.35a1.8 1.8 0 0 1 3.45.65c0 1.05-1.15 1.4-1.55 1.95-.18.24-.15.52-.15.8",
			stroke: "currentColor",
			strokeLinecap: "round"
		}), import_react.createElement("circle", {
			cx: "8",
			cy: "11.7",
			r: "0.65",
			fill: "currentColor"
		})));
	}
	//#endregion
	//#region src/client/preset-picker.tsx
	const GLOBAL_PRESET_KEYS = [
		"code",
		"node_review_rounds",
		"worktree_mode",
		"starter_preset"
	];
	function presetSwitchHasCost(reading) {
		if (reading === null || !reading.ok) return false;
		if (reading.presetMode === null) return true;
		return GLOBAL_PRESET_KEYS.some((key) => reading.entries[key]?.layer === "global");
	}
	const BASE_OPTIONS = ["general", "code"];
	const CUSTOM_OPTIONS = [
		"general",
		"code",
		"custom"
	];
	function PresetBadgeIcon(props) {
		if (props.option === "general") return import_react.createElement("svg", {
			viewBox: "0 0 24 24",
			width: "15",
			height: "15",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.6",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		}, import_react.createElement("rect", {
			x: "4.5",
			y: "7",
			width: "15",
			height: "12",
			rx: "2"
		}), import_react.createElement("path", { d: "M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" }));
		if (props.option === "code") return import_react.createElement("svg", {
			viewBox: "0 0 24 24",
			width: "15",
			height: "15",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.6",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		}, import_react.createElement("path", { d: "M8.5 8 4.5 12l4 4" }), import_react.createElement("path", { d: "M15.5 8l4 4-4 4" }));
		return import_react.createElement("svg", {
			viewBox: "0 0 24 24",
			width: "15",
			height: "15",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.6",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		}, import_react.createElement("path", { d: "M5 8h9M18 8h1M5 12h2M11 12h8M5 16h11M19 16h0" }), import_react.createElement("circle", {
			cx: "16",
			cy: "8",
			r: "1.6"
		}), import_react.createElement("circle", {
			cx: "9",
			cy: "12",
			r: "1.6"
		}), import_react.createElement("circle", {
			cx: "17",
			cy: "16",
			r: "1.6"
		}));
	}
	function TourCardVisual(props) {
		if (props.option === "general") return import_react.createElement("div", {
			className: "superworker-tour-sp-visual",
			"aria-hidden": "true"
		}, import_react.createElement("span", { className: "superworker-tour-sp-wire" }), import_react.createElement("span", { className: "superworker-tour-sp-node-wrap" }, import_react.createElement("span", { className: "superworker-tour-sp-node" }, import_react.createElement("span", { className: "superworker-tour-sp-halo" }), import_react.createElement("svg", {
			viewBox: "0 0 16 16",
			width: "15",
			height: "15",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.7",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		}, import_react.createElement("path", { d: "M3.8 8.3 6.6 11.1 12.2 5.2" })))), import_react.createElement("span", { className: "superworker-tour-sp-wire" }));
		if (props.option === "code") return import_react.createElement("div", {
			className: "superworker-tour-sp-visual",
			"aria-hidden": "true"
		}, import_react.createElement("span", { className: "superworker-tour-sp-wire" }), import_react.createElement("span", { className: "superworker-tour-sp-node-wrap" }, import_react.createElement("svg", {
			className: "superworker-tour-sp-orbit",
			viewBox: "0 0 56 56"
		}, import_react.createElement("circle", {
			cx: "28",
			cy: "28",
			r: "24",
			fill: "none",
			stroke: "currentColor",
			strokeOpacity: "0.22",
			strokeWidth: "1.2",
			strokeDasharray: "3 4"
		}), import_react.createElement("path", {
			d: "M28 4 A24 24 0 0 1 52 28",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.5",
			strokeLinecap: "round"
		}), import_react.createElement("circle", {
			cx: "52",
			cy: "28",
			r: "2.6",
			fill: "currentColor"
		})), import_react.createElement("span", { className: "superworker-tour-sp-node" }, import_react.createElement("svg", {
			viewBox: "0 0 18 18",
			width: "15",
			height: "15",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.6",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		}, import_react.createElement("path", { d: "M6.5 6 3.5 9l3 3" }), import_react.createElement("path", { d: "M11.5 6l3 3-3 3" })))), import_react.createElement("span", { className: "superworker-tour-sp-wire" }));
		return import_react.createElement("div", {
			className: "superworker-tour-sp-visual",
			"aria-hidden": "true"
		}, import_react.createElement("span", { className: "superworker-tour-sp-wire" }), import_react.createElement("span", { className: "superworker-tour-sp-node-wrap" }, import_react.createElement("span", { className: "superworker-tour-sp-node" }, import_react.createElement("svg", {
			viewBox: "0 0 18 18",
			width: "15",
			height: "15",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.5",
			strokeLinecap: "round"
		}, import_react.createElement("path", { d: "M3.5 5.5h6M13.5 5.5h1M3.5 9h2M9.5 9h5M3.5 12.5h8M14.5 12.5h0" }), import_react.createElement("circle", {
			cx: "11.5",
			cy: "5.5",
			r: "1.4"
		}), import_react.createElement("circle", {
			cx: "7.5",
			cy: "9",
			r: "1.4"
		}), import_react.createElement("circle", {
			cx: "13",
			cy: "12.5",
			r: "1.4"
		})))), import_react.createElement("span", { className: "superworker-tour-sp-wire" }));
	}
	function PresetPicker(props) {
		const t = useT();
		const [pendingPreset, setPendingPreset] = import_react.useState(null);
		import_react.useEffect(() => {
			if (pendingPreset !== null && props.presetMode === pendingPreset) setPendingPreset(null);
		}, [pendingPreset, props.presetMode]);
		const isTour = props.variant === "tour";
		const active = props.active !== false;
		const disabled = Boolean(props.disabled);
		const options = props.presetMode === null ? CUSTOM_OPTIONS : BASE_OPTIONS;
		const titleOf = (option) => option === "custom" ? t("settings.preset.custom") : t(`common.preset.${option}`);
		const isPicked = (option) => {
			if (props.presetMode === void 0) return false;
			if (option === "custom") return props.presetMode === null;
			return props.presetMode === option;
		};
		const handleSelect = (option) => {
			if (disabled) return;
			if (option === "custom") {
				setPendingPreset(null);
				return;
			}
			if (props.presetMode === option) {
				setPendingPreset(null);
				return;
			}
			if (props.hasCost) {
				setPendingPreset(option);
				return;
			}
			setPendingPreset(null);
			props.onApply(option);
		};
		const confirmBar = pendingPreset !== null ? import_react.createElement("div", {
			className: isTour ? "superworker-tour-sp-confirm" : "superworker-settings-confirm-bar",
			role: "region",
			"aria-live": "polite"
		}, import_react.createElement("span", { className: isTour ? "superworker-tour-sp-confirm-text" : "superworker-settings-confirm-text" }, t("settings.preset.confirm.text", { preset: t(`common.preset.${pendingPreset}`) })), import_react.createElement("div", { className: isTour ? "superworker-tour-sp-confirm-actions" : "superworker-settings-confirm-actions" }, import_react.createElement("button", {
			type: "button",
			className: isTour ? "superworker-tour-btn" : "superworker-settings-reset",
			onClick: () => setPendingPreset(null)
		}, t("common.cancel")), import_react.createElement("button", {
			type: "button",
			className: isTour ? "superworker-tour-btn is-primary" : "superworker-settings-btn-primary",
			onClick: () => {
				const chosen = pendingPreset;
				setPendingPreset(null);
				props.onApply(chosen);
			}
		}, t("settings.preset.confirm.apply")))) : null;
		if (isTour) return import_react.createElement(import_react.Fragment, null, import_react.createElement("div", {
			className: "superworker-tour-sp-tracks",
			role: "radiogroup",
			"aria-label": t("tour.preset.group.aria")
		}, options.map((option) => {
			const picked = isPicked(option);
			return import_react.createElement("button", {
				key: option,
				type: "button",
				className: `superworker-tour-sp-track is-${option}${picked ? " is-picked" : ""}`,
				"data-preset": option,
				role: "radio",
				"aria-checked": picked,
				disabled,
				tabIndex: active ? 0 : -1,
				onClick: () => handleSelect(option)
			}, import_react.createElement("div", { className: "superworker-tour-sp-head" }, import_react.createElement("div", {
				className: "superworker-tour-sp-badge",
				"aria-hidden": "true"
			}, import_react.createElement(PresetBadgeIcon, { option })), import_react.createElement("b", { className: "superworker-tour-sp-name" }, titleOf(option))), import_react.createElement(TourCardVisual, { option }), import_react.createElement("ul", { className: "superworker-tour-sp-bullets" }, import_react.createElement("li", null, t(`tour.preset.${option}.b1`)), import_react.createElement("li", null, t(`tour.preset.${option}.b2`)), import_react.createElement("li", null, t(`tour.preset.${option}.b3`))));
		})), confirmBar);
		return import_react.createElement("div", { className: "superworker-settings-preset-wrap" }, import_react.createElement("div", {
			className: "superworker-settings-preset-cards",
			role: "radiogroup",
			"aria-label": t("tour.preset.group.aria")
		}, options.map((option) => {
			const picked = isPicked(option);
			return import_react.createElement("button", {
				key: option,
				type: "button",
				className: `superworker-settings-preset-card is-${option}${picked ? " is-picked" : ""}`,
				"data-preset": option,
				role: "radio",
				"aria-checked": picked,
				disabled,
				onClick: () => handleSelect(option)
			}, import_react.createElement("div", { className: "superworker-settings-preset-head" }, import_react.createElement("span", {
				className: "superworker-settings-preset-badge",
				"aria-hidden": "true"
			}, import_react.createElement(PresetBadgeIcon, { option })), import_react.createElement("span", { className: "superworker-settings-preset-name" }, titleOf(option))), import_react.createElement("span", { className: "superworker-settings-preset-desc" }, t(`settings.preset.option.${option}.desc`)));
		})), confirmBar);
	}
	//#endregion
	//#region src/client/tour-scenes.tsx
	function sceneClass(screen, state) {
		if (state === "off") return `superworker-tour-scene ${screen}`;
		return `superworker-tour-scene ${screen} ${state === "on" ? "is-on" : "is-past"}`;
	}
	function TourSceneWelcome(props) {
		const t = useT();
		return import_react.createElement("section", {
			className: sceneClass("superworker-tour-s1", props.state),
			"aria-hidden": "true"
		}, import_react.createElement("div", { className: "superworker-tour-s1-glow" }), import_react.createElement("svg", {
			className: "superworker-tour-s1-star",
			viewBox: "0 0 12 12",
			width: "10",
			height: "10"
		}, import_react.createElement("path", {
			d: "M6 1L7.2 4.8L11 6L7.2 7.2L6 11L4.8 7.2L1 6L4.8 4.8Z",
			fill: "currentColor"
		})), import_react.createElement("svg", {
			className: "superworker-tour-s1-star",
			viewBox: "0 0 12 12",
			width: "8",
			height: "8"
		}, import_react.createElement("path", {
			d: "M6 1L7.2 4.8L11 6L7.2 7.2L6 11L4.8 7.2L1 6L4.8 4.8Z",
			fill: "currentColor"
		})), import_react.createElement("svg", {
			className: "superworker-tour-s1-star",
			viewBox: "0 0 12 12",
			width: "11",
			height: "11"
		}, import_react.createElement("path", {
			d: "M6 1L7.2 4.8L11 6L7.2 7.2L6 11L4.8 7.2L1 6L4.8 4.8Z",
			fill: "currentColor"
		})), import_react.createElement("svg", {
			className: "superworker-tour-s1-star",
			viewBox: "0 0 12 12",
			width: "8",
			height: "8"
		}, import_react.createElement("path", {
			d: "M6 1L7.2 4.8L11 6L7.2 7.2L6 11L4.8 7.2L1 6L4.8 4.8Z",
			fill: "currentColor"
		})), import_react.createElement("svg", {
			className: "superworker-tour-s1-star",
			viewBox: "0 0 12 12",
			width: "7",
			height: "7"
		}, import_react.createElement("path", {
			d: "M6 1L7.2 4.8L11 6L7.2 7.2L6 11L4.8 7.2L1 6L4.8 4.8Z",
			fill: "currentColor"
		})), import_react.createElement("svg", {
			className: "superworker-tour-s1-star",
			viewBox: "0 0 12 12",
			width: "9",
			height: "9"
		}, import_react.createElement("path", {
			d: "M6 1L7.2 4.8L11 6L7.2 7.2L6 11L4.8 7.2L1 6L4.8 4.8Z",
			fill: "currentColor"
		})), import_react.createElement("svg", {
			className: "superworker-tour-s1-star",
			viewBox: "0 0 12 12",
			width: "9",
			height: "9"
		}, import_react.createElement("path", {
			d: "M6 1L7.2 4.8L11 6L7.2 7.2L6 11L4.8 7.2L1 6L4.8 4.8Z",
			fill: "currentColor"
		})), import_react.createElement("div", { className: "superworker-tour-s1-flow" }, import_react.createElement("span", { className: "superworker-tour-s1-wire superworker-tour-a" }, import_react.createElement("i", { className: "superworker-tour-s1-spark" })), import_react.createElement("span", { className: "superworker-tour-s1-wire superworker-tour-b" }, import_react.createElement("i", { className: "superworker-tour-s1-spark" })), import_react.createElement("div", { className: "superworker-tour-s1-node" }, import_react.createElement("div", { className: "superworker-tour-s1-orb" }, import_react.createElement("svg", {
			viewBox: "0 0 20 20",
			width: "22",
			height: "22",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.5",
			strokeLinejoin: "round"
		}, import_react.createElement("path", { d: "M4 5.5A2.5 2.5 0 0 1 6.5 3h7A2.5 2.5 0 0 1 16 5.5v5a2.5 2.5 0 0 1-2.5 2.5H9l-3.5 3v-3H6.5A2.5 2.5 0 0 1 4 10.5z" }), import_react.createElement("path", {
			d: "M7.5 7.2h5M7.5 9.6h3",
			strokeLinecap: "round"
		}))), import_react.createElement("div", { className: "superworker-tour-s1-label" }, t("tour.stage.welcome.node1.label")), import_react.createElement("div", { className: "superworker-tour-s1-sub" }, t("tour.stage.welcome.node1.sub"))), import_react.createElement("div", { className: "superworker-tour-s1-node" }, import_react.createElement("div", { className: "superworker-tour-s1-orb" }, import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "22",
			height: "22"
		}, import_react.createElement("path", {
			d: "M6 3.6 3.4 8.7M6 3.6l2.6 5.1",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: ".9"
		}), import_react.createElement("circle", {
			cx: "6",
			cy: "2.7",
			r: "1.3",
			fill: "currentColor"
		}), import_react.createElement("circle", {
			cx: "2.9",
			cy: "9.2",
			r: "1.3",
			fill: "currentColor"
		}), import_react.createElement("circle", {
			cx: "9.1",
			cy: "9.2",
			r: "1.3",
			fill: "currentColor"
		}))), import_react.createElement("div", { className: "superworker-tour-s1-label" }, t("tour.stage.welcome.node2.label")), import_react.createElement("div", { className: "superworker-tour-s1-sub" }, t("tour.stage.welcome.node2.sub"))), import_react.createElement("div", { className: "superworker-tour-s1-node" }, import_react.createElement("div", { className: "superworker-tour-s1-orb" }, import_react.createElement("svg", {
			viewBox: "0 0 20 20",
			width: "22",
			height: "22",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.5",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		}, import_react.createElement("path", { d: "M5 10.5l3.2 3.2L15 6.5" }))), import_react.createElement("div", { className: "superworker-tour-s1-label" }, t("tour.stage.welcome.node3.label")), import_react.createElement("div", { className: "superworker-tour-s1-sub" }, t("tour.stage.welcome.node3.sub")))));
	}
	function TourScenePreset(props) {
		const active = props.state === "on";
		return import_react.createElement("section", {
			className: sceneClass("superworker-tour-sp", props.state),
			"aria-hidden": !active || void 0
		}, import_react.createElement("div", {
			className: "superworker-tour-sp-glow",
			"aria-hidden": "true"
		}), import_react.createElement(PresetPicker, {
			variant: "tour",
			presetMode: props.presetMode,
			hasCost: props.hasCost,
			disabled: !props.canPreset,
			active,
			onApply: props.onPick
		}));
	}
	function TourScenePlus(props) {
		const t = useT();
		return import_react.createElement("section", {
			className: sceneClass("superworker-tour-s2", props.state),
			"aria-hidden": "true"
		}, import_react.createElement("div", { className: "superworker-tour-mini-head" }, import_react.createElement("span", { className: "superworker-tour-mini-brand" }, t("brand.mark")), import_react.createElement("div", { className: "superworker-tour-mini-tabs" }, import_react.createElement("span", null, t("view.overview")), import_react.createElement("span", null, t("view.nodes")), import_react.createElement("span", null, t("view.issue")), import_react.createElement("span", null, t("tabs.more"), " ▾")), import_react.createElement("div", { className: "superworker-tour-mini-icons" }, import_react.createElement("i", null), import_react.createElement("i", null))), import_react.createElement("div", {
			className: "superworker-tour-win superworker-tour-s2-ghost",
			style: {
				left: 24,
				top: 52,
				width: 230,
				height: 132
			}
		}, import_react.createElement("i", { style: { width: "50%" } }), import_react.createElement("i", { style: { width: "78%" } }), import_react.createElement("i", { style: { width: "64%" } }), import_react.createElement("i", { style: { width: "40%" } })), import_react.createElement("div", {
			className: "superworker-tour-win superworker-tour-s2-ghost",
			style: {
				left: 278,
				top: 52,
				width: 200,
				height: 74
			}
		}, import_react.createElement("i", { style: { width: "60%" } }), import_react.createElement("i", { style: { width: "36%" } })), import_react.createElement("span", { className: "superworker-tour-s2-hint" }, t("tour.stage.plus.hint")), import_react.createElement("div", { className: "superworker-tour-s2-toast" }, import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "11",
			height: "11",
			"aria-hidden": "true"
		}, import_react.createElement("path", {
			d: "M2.5 6.3l2.3 2.3L9.5 3.8",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.4",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		})), import_react.createElement("span", null, t("tour.stage.plus.toast")), import_react.createElement("code", null, "/sw-route")), import_react.createElement("div", { className: "superworker-tour-s2-fab" }, import_react.createElement("span", { className: "superworker-tour-s2-door is-route" }, import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "12",
			height: "12",
			"aria-hidden": "true"
		}, import_react.createElement("path", {
			d: "M6 3.6 3.4 8.7M6 3.6l2.6 5.1",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.1"
		}), import_react.createElement("circle", {
			cx: "6",
			cy: "2.7",
			r: "1.3",
			fill: "currentColor"
		}), import_react.createElement("circle", {
			cx: "2.9",
			cy: "9.2",
			r: "1.3",
			fill: "currentColor"
		}), import_react.createElement("circle", {
			cx: "9.1",
			cy: "9.2",
			r: "1.3",
			fill: "currentColor"
		})), "/sw-route"), import_react.createElement("span", { className: "superworker-tour-s2-door is-conduct" }, import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "12",
			height: "12",
			"aria-hidden": "true"
		}, import_react.createElement("path", {
			d: "M4.2 2.9v6.2l5-3.1z",
			fill: "currentColor"
		})), "/sw-conduct"), import_react.createElement("span", { className: "superworker-tour-s2-pin" }, import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "13",
			height: "13",
			"aria-hidden": "true"
		}, import_react.createElement("path", {
			d: "M6 3.1v5.8M3.1 6h5.8",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.4",
			strokeLinecap: "round"
		})))), import_react.createElement("svg", {
			className: "superworker-tour-cursor",
			viewBox: "0 0 16 18"
		}, import_react.createElement("path", { d: "M1.5 1.2v13.6l3.6-3.3 2.4 5.3 2.3-1-2.4-5.2h4.9z" })));
	}
	function TourSceneCurrent(props) {
		const t = useT();
		return import_react.createElement("section", {
			className: sceneClass("superworker-tour-s3", props.state),
			"aria-hidden": "true"
		}, import_react.createElement("div", { className: "superworker-tour-mini-head" }, import_react.createElement("span", { className: "superworker-tour-mini-brand" }, t("brand.mark")), import_react.createElement("div", { className: "superworker-tour-mini-tabs" }, import_react.createElement("span", { className: "is-focus" }, t("view.overview")), import_react.createElement("span", null, t("view.nodes")), import_react.createElement("span", null, t("view.issue")), import_react.createElement("span", null, t("tabs.more"), " ▾")), import_react.createElement("div", { className: "superworker-tour-mini-icons" }, import_react.createElement("i", null), import_react.createElement("i", null))), import_react.createElement("svg", {
			className: "superworker-tour-s3-links",
			viewBox: "0 0 664 268",
			preserveAspectRatio: "none"
		}, import_react.createElement("path", {
			className: "superworker-tour-link is-live",
			d: "M294 200 C334 200 334 95 374 95"
		}), import_react.createElement("path", {
			className: "superworker-tour-link is-live",
			d: "M294 200 C334 200 334 197 374 197"
		})), import_react.createElement("div", { className: "superworker-tour-win superworker-tour-s3-main" }, import_react.createElement("div", { className: "superworker-tour-s3-whead" }, import_react.createElement("span", { className: "superworker-tour-ring" }), t("tour.stage.current.agent"), import_react.createElement("code", null, "/sw-conduct")), import_react.createElement("div", { className: "superworker-tour-s3-row" }, import_react.createElement("span", { className: "superworker-tour-s3-tag" }, t("tour.stage.current.think")), t("tour.stage.current.thinkText")), import_react.createElement("div", { className: "superworker-tour-s3-row" }, import_react.createElement("span", { className: "superworker-tour-s3-tag" }, t("tour.stage.current.read")), import_react.createElement("code", null, "src/theme.ts")), import_react.createElement("div", { className: "superworker-tour-s3-row" }, import_react.createElement("span", { className: "superworker-tour-s3-tag" }, t("tour.stage.current.write")), import_react.createElement("code", null, "styles/dark.css")), import_react.createElement("div", { className: "superworker-tour-s3-row" }, import_react.createElement("span", { className: "superworker-tour-s3-tag is-out" }, t("tour.stage.current.dispatch")), t("tour.stage.current.dispatchText"))), import_react.createElement("div", { className: "superworker-tour-win superworker-tour-s3-child superworker-tour-c1" }, import_react.createElement("div", { className: "superworker-tour-s3-whead" }, import_react.createElement("span", { className: "superworker-tour-ring" }), import_react.createElement("span", { className: "superworker-tour-s3-role" }, t("tour.stage.current.subagent")), t("tour.stage.current.palette"), import_react.createElement("code", null, t("tour.stage.current.running"))), import_react.createElement("div", { className: "superworker-tour-s3-bar" })), import_react.createElement("div", { className: "superworker-tour-win superworker-tour-s3-child superworker-tour-c2 is-gate" }, import_react.createElement("div", { className: "superworker-tour-s3-whead" }, import_react.createElement("span", { className: "superworker-tour-s3-gatedot" }), import_react.createElement("span", { className: "superworker-tour-s3-role" }, t("tour.stage.current.subagent")), t("tour.stage.current.review"), import_react.createElement("code", null, t("gate.checkpoint"))), import_react.createElement("span", { className: "superworker-tour-s3-badge" }, t("tour.stage.current.waiting"))));
	}
	function TourSceneOverview(props) {
		const t = useT();
		return import_react.createElement("section", {
			className: sceneClass("superworker-tour-s4", props.state),
			"aria-hidden": "true"
		}, import_react.createElement("div", { className: "superworker-tour-mini-head" }, import_react.createElement("span", { className: "superworker-tour-mini-brand" }, t("brand.mark")), import_react.createElement("div", { className: "superworker-tour-mini-tabs" }, import_react.createElement("span", null, t("view.overview")), import_react.createElement("span", { className: "is-focus" }, t("view.nodes")), import_react.createElement("span", null, t("view.issue")), import_react.createElement("span", null, t("tabs.more"), " ▾")), import_react.createElement("div", { className: "superworker-tour-mini-icons" }, import_react.createElement("i", null), import_react.createElement("i", null))), import_react.createElement("div", { className: "superworker-tour-s4-band" }, import_react.createElement("div", { className: "superworker-tour-seg" }, import_react.createElement("i", { className: "superworker-tour-seg-thumb" }), import_react.createElement("span", null, t("tour.stage.overview.map")), import_react.createElement("span", null, t("tour.stage.overview.achievements")), import_react.createElement("span", null, t("tour.stage.overview.details"))), import_react.createElement("div", { className: "superworker-tour-s4-count" }, import_react.createElement("span", { className: "superworker-tour-run" }, t("tour.stage.overview.running"), " ", import_react.createElement("b", null, "1")), import_react.createElement("span", { className: "superworker-tour-gate" }, t("tour.stage.overview.pending"), " ", import_react.createElement("b", null, "1")), import_react.createElement("span", null, t("tour.stage.overview.done"), " ", import_react.createElement("b", null, "3")))), import_react.createElement("div", { className: "superworker-tour-s4-map" }, import_react.createElement("svg", {
			className: "superworker-tour-s4-links",
			viewBox: "0 0 664 184",
			preserveAspectRatio: "none"
		}, import_react.createElement("path", {
			className: "superworker-tour-link is-done",
			d: "M108 85 L136 85"
		}), import_react.createElement("path", {
			className: "superworker-tour-link is-done",
			d: "M224 85 C243 85 243 47 262 47"
		}), import_react.createElement("path", {
			className: "superworker-tour-link is-done",
			d: "M224 85 C243 85 243 123 262 123"
		}), import_react.createElement("path", {
			className: "superworker-tour-link is-live",
			d: "M360 47 C379 47 379 85 398 85"
		}), import_react.createElement("path", {
			className: "superworker-tour-link is-done",
			d: "M360 123 C379 123 379 85 398 85"
		}), import_react.createElement("path", {
			className: "superworker-tour-link is-idle",
			d: "M496 85 L534 85"
		})), import_react.createElement("div", {
			className: "superworker-tour-node",
			style: {
				left: 20,
				top: 72,
				width: 88
			}
		}, import_react.createElement("svg", {
			className: "superworker-tour-tick",
			viewBox: "0 0 12 12",
			width: "11",
			height: "11"
		}, import_react.createElement("path", {
			d: "M2.5 6.3l2.3 2.3L9.5 3.8",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.5",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		})), t("tour.stage.overview.node.scope")), import_react.createElement("div", {
			className: "superworker-tour-node",
			style: {
				left: 136,
				top: 72,
				width: 88
			}
		}, import_react.createElement("svg", {
			className: "superworker-tour-tick",
			viewBox: "0 0 12 12",
			width: "11",
			height: "11"
		}, import_react.createElement("path", {
			d: "M2.5 6.3l2.3 2.3L9.5 3.8",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.5",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		})), t("tour.stage.overview.node.design")), import_react.createElement("div", {
			className: "superworker-tour-node is-run",
			style: {
				left: 262,
				top: 34,
				width: 98
			}
		}, import_react.createElement("span", { className: "superworker-tour-ring" }), t("tour.stage.current.palette")), import_react.createElement("div", {
			className: "superworker-tour-node",
			style: {
				left: 262,
				top: 110,
				width: 98
			}
		}, import_react.createElement("svg", {
			className: "superworker-tour-tick",
			viewBox: "0 0 12 12",
			width: "11",
			height: "11"
		}, import_react.createElement("path", {
			d: "M2.5 6.3l2.3 2.3L9.5 3.8",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.5",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		})), t("tour.stage.overview.node.toggle")), import_react.createElement("div", {
			className: "superworker-tour-node is-gate",
			style: {
				left: 398,
				top: 72,
				width: 98
			}
		}, import_react.createElement("span", { className: "superworker-tour-s3-gatedot" }), t("tour.stage.overview.node.review")), import_react.createElement("div", {
			className: "superworker-tour-node is-idle",
			style: {
				left: 534,
				top: 72,
				width: 88
			}
		}, import_react.createElement("span", { className: "superworker-tour-hollow" }), t("tour.stage.overview.node.release"))), import_react.createElement("div", { className: "superworker-tour-s4-list" }, import_react.createElement("div", { className: "superworker-tour-ach" }, import_react.createElement("span", { className: "superworker-tour-medal" }, import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "10",
			height: "10"
		}, import_react.createElement("path", {
			d: "M2.5 6.3l2.3 2.3L9.5 3.8",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.6",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		}))), t("tour.stage.overview.node.toggle"), import_react.createElement("span", { className: "superworker-tour-ach-state" }, t("state.done")), import_react.createElement("small", null, t("tour.stage.overview.ago.now"))), import_react.createElement("div", { className: "superworker-tour-ach" }, import_react.createElement("span", { className: "superworker-tour-medal" }, import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "10",
			height: "10"
		}, import_react.createElement("path", {
			d: "M2.5 6.3l2.3 2.3L9.5 3.8",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.6",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		}))), t("tour.stage.overview.node.design"), import_react.createElement("span", { className: "superworker-tour-ach-state" }, t("state.done")), import_react.createElement("small", null, t("tour.stage.overview.ago.hour1"))), import_react.createElement("div", { className: "superworker-tour-ach" }, import_react.createElement("span", { className: "superworker-tour-medal" }, import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "10",
			height: "10"
		}, import_react.createElement("path", {
			d: "M2.5 6.3l2.3 2.3L9.5 3.8",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.6",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		}))), t("tour.stage.overview.node.scope"), import_react.createElement("span", { className: "superworker-tour-ach-state" }, t("state.done")), import_react.createElement("small", null, t("tour.stage.overview.ago.hour2")))), import_react.createElement("svg", {
			className: "superworker-tour-cursor",
			viewBox: "0 0 16 18"
		}, import_react.createElement("path", { d: "M1.5 1.2v13.6l3.6-3.3 2.4 5.3 2.3-1-2.4-5.2h4.9z" })));
	}
	const GO_RESET = {
		question: false,
		answer: false,
		answerText: false,
		typed: null,
		focus: false,
		ready: false,
		press: false
	};
	const GO_BEATS = {
		question: 300,
		answer: 900,
		answerText: 2100,
		focus: 3600,
		typeStart: 3900,
		typeStep: 110,
		ready: 200,
		press: 1100,
		release: 1250,
		restart: 2800
	};
	function prefersStill() {
		try {
			return matchMedia("(prefers-reduced-motion: reduce)").matches;
		} catch {
			return false;
		}
	}
	function TourSceneGo(props) {
		const t = useT();
		const idea = t("tour.stage.go.idea");
		const [reduced] = import_react.useState(prefersStill);
		const [frame, setFrame] = import_react.useState(GO_RESET);
		import_react.useLayoutEffect(() => {
			if (props.state !== "on" || reduced) return void 0;
			let timers = [];
			const at = (ms, then) => {
				timers.push(setTimeout(then, ms));
			};
			const patch = (next) => {
				setFrame((prev) => ({
					...prev,
					...next
				}));
			};
			const run = () => {
				timers = [];
				setFrame(GO_RESET);
				at(GO_BEATS.question, () => patch({ question: true }));
				at(GO_BEATS.answer, () => patch({ answer: true }));
				at(GO_BEATS.answerText, () => patch({ answerText: true }));
				at(GO_BEATS.focus, () => patch({
					focus: true,
					typed: 0
				}));
				for (let i = 1; i <= idea.length; i += 1) at(GO_BEATS.typeStart + i * GO_BEATS.typeStep, () => patch({ typed: i }));
				const done = GO_BEATS.typeStart + idea.length * GO_BEATS.typeStep;
				at(done + GO_BEATS.ready, () => patch({ ready: true }));
				at(done + GO_BEATS.press, () => patch({ press: true }));
				at(done + GO_BEATS.release, () => patch({ press: false }));
				at(done + GO_BEATS.restart, run);
			};
			run();
			return () => {
				timers.forEach(clearTimeout);
			};
		}, [
			props.state,
			reduced,
			idea.length
		]);
		const shown = reduced && props.state === "on" ? {
			...GO_RESET,
			question: true,
			answer: true,
			answerText: true,
			typed: idea.length,
			focus: true,
			ready: true
		} : frame;
		return import_react.createElement("section", {
			className: sceneClass("superworker-tour-s5", props.state),
			"aria-hidden": "true"
		}, import_react.createElement("div", { className: "superworker-tour-s5-head" }, import_react.createElement("i", null), import_react.createElement("span", { className: "superworker-tour-s5-brand" }, "DSH"), t("tour.stage.go.title")), import_react.createElement("div", { className: "superworker-tour-s5-chat" }, import_react.createElement("div", { className: `superworker-tour-bubble me${shown.question ? " is-on" : ""}` }, t("tour.stage.go.question")), import_react.createElement("div", { className: `superworker-tour-bubble superworker-tour-ai${shown.answer ? " is-on" : ""}` }, shown.answerText ? import_react.createElement(import_react.Fragment, null, import_react.createElement("b", null, t("tour.stage.go.answer.command")), t("tour.stage.go.answer.commandText"), import_react.createElement("b", null, t("tour.stage.go.answer.idea")), t("tour.stage.go.answer.ideaText")) : import_react.createElement("span", { className: "superworker-tour-typing" }, import_react.createElement("i", null), import_react.createElement("i", null), import_react.createElement("i", null)))), import_react.createElement("div", { className: `superworker-tour-s5-input${shown.focus ? " is-focus" : ""}` }, import_react.createElement("div", { className: "superworker-tour-s5-text" }, shown.typed === null ? import_react.createElement("span", { className: "superworker-tour-ph" }, t("tour.stage.go.placeholder")) : import_react.createElement(import_react.Fragment, null, import_react.createElement("span", { className: "superworker-tour-slash" }, "/sw-route"), import_react.createElement("span", null, idea.slice(0, shown.typed)), import_react.createElement("span", { className: "superworker-tour-caret" }))), import_react.createElement("span", { className: `superworker-tour-s5-send${shown.ready ? " is-ready" : ""}${shown.press ? " is-press" : ""}` }, import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "12",
			height: "12",
			"aria-hidden": "true"
		}, import_react.createElement("path", {
			d: "M6 9.5v-7M3 5.2 6 2.3l3 2.9",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.4",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		})))));
	}
	//#endregion
	//#region src/client/tour.tsx
	const SCREENS = 6;
	function TourDialog(props) {
		const t = useT();
		const { canStart, busy, onStart, onSkip } = props;
		const [nav, setNav] = import_react.useState({
			step: 0,
			from: 0,
			dir: 1
		});
		const next = import_react.useRef(null);
		const start = import_react.useRef(null);
		const go = import_react.useCallback((to) => {
			setNav((now) => {
				const step = Math.min(Math.max(to, 0), 5);
				if (step === now.step) return now;
				return {
					step,
					from: now.step,
					dir: step > now.step ? 1 : -1
				};
			});
		}, []);
		const first = nav.step === 0;
		const last = nav.step === 5;
		import_react.useEffect(() => {
			next.current?.focus();
		}, []);
		import_react.useEffect(() => {
			const onKey = (event) => {
				if (event.key === "Escape") {
					onSkip();
					return;
				}
				if (event.key === "ArrowRight") go(nav.step + 1);
				else if (event.key === "ArrowLeft") go(nav.step - 1);
			};
			document.addEventListener("keydown", onKey);
			return () => document.removeEventListener("keydown", onKey);
		}, [
			go,
			nav.step,
			onSkip
		]);
		const sceneState = (index) => {
			if (index === nav.step) return "on";
			if (index === nav.from) return "past";
			return "off";
		};
		const words = (index) => `superworker-tour-words${index === nav.step ? " is-on" : ""}`;
		return import_react.createElement("div", {
			className: "superworker-tour-mask",
			onClick: (event) => {
				const target = event.target;
				if (target !== null && typeof target.closest === "function" && target.closest("button") !== null) return;
				if (!first && !last) go(nav.step + 1);
			}
		}, import_react.createElement("div", {
			className: `superworker-tour${first ? " is-first" : ""}`,
			role: "dialog",
			"aria-modal": "true",
			"aria-labelledby": `superworker-tour-title-${nav.step}`
		}, import_react.createElement("div", { className: "superworker-tour-body" }, import_react.createElement("div", {
			className: "superworker-tour-stage",
			style: { "--dir": nav.dir }
		}, import_react.createElement(TourScenePreset, {
			state: sceneState(0),
			canPreset: Boolean(props.canPreset && !busy && props.globalReading?.ok),
			presetMode: props.globalReading?.ok ? props.globalReading.presetMode ?? null : void 0,
			hasCost: presetSwitchHasCost(props.globalReading ?? null),
			onPick: (name) => {
				props.onPreset?.(name);
			}
		}), import_react.createElement(TourSceneWelcome, { state: sceneState(1) }), import_react.createElement(TourScenePlus, { state: sceneState(2) }), import_react.createElement(TourSceneCurrent, { state: sceneState(3) }), import_react.createElement(TourSceneOverview, { state: sceneState(4) }), import_react.createElement(TourSceneGo, { state: sceneState(5) }))), import_react.createElement("div", {
			className: "superworker-tour-copy",
			"aria-live": "polite"
		}, import_react.createElement("div", { className: words(0) }, import_react.createElement("h2", { id: "superworker-tour-title-0" }, t("tour.preset.title")), import_react.createElement("p", null, t("tour.preset.body")), import_react.createElement("span", { className: "superworker-tour-hint" }, t("tour.preset.hint"))), import_react.createElement("div", { className: words(1) }, import_react.createElement("h2", { id: "superworker-tour-title-1" }, t("tour.s1.title")), import_react.createElement("p", null, t("tour.s1.body1"), import_react.createElement("br", null), t("tour.s1.body2"))), import_react.createElement("div", { className: words(2) }, import_react.createElement("h2", { id: "superworker-tour-title-2" }, t("tour.s2.title")), import_react.createElement("p", null, t("tour.s2.lead")), import_react.createElement("ul", { className: "superworker-tour-list" }, import_react.createElement("li", null, import_react.createElement("span", { className: "superworker-tour-cmd" }, "/sw-route"), " ", t("tour.s2.route")), import_react.createElement("li", null, import_react.createElement("span", { className: "superworker-tour-cmd is-conduct" }, "/sw-conduct"), " ", t("tour.s2.conduct")))), import_react.createElement("div", { className: words(3) }, import_react.createElement("h2", { id: "superworker-tour-title-3" }, t("tour.s3.title")), import_react.createElement("p", null, t("tour.s3.body"))), import_react.createElement("div", { className: words(4) }, import_react.createElement("h2", { id: "superworker-tour-title-4" }, t("tour.s4.title")), import_react.createElement("p", null, t("tour.s4.body"), import_react.createElement("span", { className: "superworker-tour-nw" }, t("tour.s4.name")), t("tour.s4.tail"))), import_react.createElement("div", { className: `${words(5)} superworker-tour-words--end` }, import_react.createElement("div", { className: "superworker-tour-words-main" }, import_react.createElement("h2", { id: "superworker-tour-title-5" }, t("tour.s5.title")), import_react.createElement("p", null, t("tour.s5.body1"), import_react.createElement("br", null), t("tour.s5.body2"))), import_react.createElement("button", {
			type: "button",
			className: "superworker-tour-btn is-primary",
			ref: start,
			disabled: !canStart || busy,
			onClick: onStart
		}, import_react.createElement("span", null, t("tour.start.lead"), import_react.createElement("code", null, "/sw-route"), t("tour.start.after")), import_react.createElement("svg", {
			viewBox: "0 0 14 14",
			width: "12",
			height: "12",
			fill: "none",
			strokeWidth: "1.5",
			"aria-hidden": "true"
		}, import_react.createElement("path", {
			d: "M3 7h8M7.5 3.5 11 7l-3.5 3.5",
			stroke: "currentColor",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		}))), import_react.createElement("span", { className: "superworker-tour-hint" }, t("tour.s5.hint.lead"), " ", import_react.createElement("b", null, "?"), " ", t("tour.s5.hint.tail")))), import_react.createElement("button", {
			type: "button",
			className: "superworker-tour-arrow superworker-tour-arrow--prev",
			"aria-label": t("tour.prev"),
			disabled: nav.step === 0,
			onClick: () => go(nav.step - 1)
		}, import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "14",
			height: "14",
			"aria-hidden": "true"
		}, import_react.createElement("path", {
			d: "M7.5 2.5 4 6l3.5 3.5",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.4",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		}))), import_react.createElement("div", { className: "superworker-tour-foot" }, import_react.createElement("div", { className: "superworker-tour-pager" }, Array.from({ length: SCREENS }, (_, index) => import_react.createElement("button", {
			key: index,
			type: "button",
			className: `superworker-tour-dot${index === nav.step ? " is-on" : ""}`,
			"aria-label": t("tour.pager", {
				index: index + 1,
				total: SCREENS
			}),
			"aria-current": index === nav.step ? "step" : void 0,
			onClick: () => go(index)
		}))), import_react.createElement("button", {
			type: "button",
			className: "superworker-tour-btn superworker-tour-skip",
			onClick: onSkip
		}, last ? t("tour.skip.last") : t("tour.skip"))), import_react.createElement("button", {
			type: "button",
			className: "superworker-tour-arrow superworker-tour-arrow--next",
			"aria-label": t("tour.next"),
			ref: next,
			disabled: last,
			onClick: () => {
				if (nav.step + 1 === 5) start.current?.focus();
				go(nav.step + 1);
			}
		}, import_react.createElement("svg", {
			viewBox: "0 0 12 12",
			width: "14",
			height: "14",
			"aria-hidden": "true"
		}, import_react.createElement("path", {
			d: "M4.5 2.5 8 6 4.5 9.5",
			fill: "none",
			stroke: "currentColor",
			strokeWidth: "1.4",
			strokeLinecap: "round",
			strokeLinejoin: "round"
		})))));
	}
	//#endregion
	//#region src/client/legacy.tsx
	function LegacyNotice(props) {
		return import_react.createElement("div", { className: "superworker-legacy" }, import_react.createElement("div", { className: "superworker-legacy-card" }, import_react.createElement("h2", { className: "superworker-legacy-title" }, props.notice.title), import_react.createElement("p", { className: "superworker-legacy-body" }, props.notice.body), import_react.createElement("button", {
			type: "button",
			className: "superworker-btn",
			disabled: props.busy,
			onClick: props.onConsult
		}, props.notice.link)));
	}
	//#endregion
	//#region src/client/notes.tsx
	const GLOBAL_VALUE = "global";
	function scopeChoices(t, cycles) {
		const out = [{
			value: GLOBAL_VALUE,
			label: t("common.global"),
			scope: "global",
			cycle: ""
		}];
		for (const cycle of cycles) out.push({
			value: `cycle:${cycle.id}`,
			label: lineName(cycle.title, cycle.id),
			scope: "cycle",
			cycle: cycle.id
		});
		return out;
	}
	function NotesPane(props) {
		const t = useT();
		const cycles = props.project?.cycles ?? [];
		const instructions = props.project?.instructions ?? [];
		const live = instructions.filter((entry) => entry.standing).length;
		const archived = instructions.length - live;
		return import_react.createElement(PaneFrame, {
			id: "notes",
			active: props.active,
			noNodes: props.noNodes,
			fill: true,
			className: "superworker-notes superworker-corner-host"
		}, props.project === null ? null : import_react.createElement(import_react.Fragment, null, archived === 0 ? null : import_react.createElement("section", { className: "superworker-band" }, import_react.createElement("div", {
			className: "superworker-seg",
			role: "group",
			"aria-label": t("notes.detail-level.aria")
		}, import_react.createElement("button", {
			type: "button",
			className: "superworker-segbtn",
			"aria-pressed": !props.showArchived,
			title: t("notes.count.tip", {
				state: t("notes.state.live"),
				count: live
			}),
			onClick: () => props.onShowArchived(false)
		}, t("pool.lean")), import_react.createElement("button", {
			type: "button",
			className: "superworker-segbtn",
			"aria-pressed": props.showArchived,
			title: t("notes.count.tip", {
				state: t("notes.archived-mark"),
				count: archived
			}),
			onClick: () => props.onShowArchived(true)
		}, t("pool.full"))), import_react.createElement("div", { className: "superworker-count" }, live === 0 ? null : import_react.createElement(Pill, {
			cls: "is-open",
			n: live,
			label: t("notes.state.live")
		}), import_react.createElement(Pill, {
			cls: "",
			n: archived,
			label: t("notes.archived-mark")
		}))), import_react.createElement("div", {
			className: "superworker-scroll",
			id: "notes-scroll",
			role: "region",
			"aria-label": t("notes.scroll.aria"),
			tabIndex: 0
		}, import_react.createElement(InstructionBook, {
			project: props.project,
			showArchived: props.showArchived,
			onArchive: props.onArchive,
			onRevive: props.onRevive,
			onDelete: props.onDelete
		}))), props.project === null ? null : import_react.createElement(LaunchCorner, { pinLabel: t("notes.launch.pin") }, (close, open) => import_react.createElement(InstructionForm, {
			cycles,
			onAdd: props.onAdd,
			close,
			open
		})));
	}
	function InstructionForm(props) {
		const t = useT();
		const [text, setText] = import_react.useState("");
		const [picked, setPicked] = import_react.useState(GLOBAL_VALUE);
		const box = import_react.useRef(null);
		const choices = scopeChoices(t, props.cycles);
		const chosen = choices.find((one) => one.value === picked) ?? choices[0];
		import_react.useEffect(() => {
			if (props.open) box.current?.focus();
		}, [props.open]);
		const { busy, submit } = useCornerForm({
			filled: text.trim().length > 0,
			focus: () => box.current?.focus(),
			send: () => props.onAdd(text.trim(), chosen.scope, chosen.cycle),
			clear: () => setText(""),
			close: props.close
		});
		return import_react.createElement("form", {
			className: "superworker-ofab-form superworker-unfold",
			onSubmit: (event) => {
				event.preventDefault();
				submit();
			}
		}, import_react.createElement("span", { className: "superworker-pick" }, import_react.createElement("select", {
			"aria-label": t("notes.scope.aria"),
			value: chosen.value,
			disabled: busy,
			onChange: (event) => setPicked(event.target.value)
		}, choices.map((one) => import_react.createElement("option", {
			key: one.value,
			value: one.value
		}, one.label)))), import_react.createElement("textarea", {
			ref: box,
			className: "superworker-textin superworker-ofab-words",
			placeholder: t("notes.text.placeholder"),
			"aria-label": t("notes.text.aria"),
			autoComplete: "off",
			value: text,
			disabled: busy,
			onChange: (event) => setText(event.target.value),
			onKeyDown: (event) => {
				if (event.key === "Enter" && !event.shiftKey) {
					event.preventDefault();
					submit();
				}
			}
		}), import_react.createElement("div", { className: "superworker-ofab-foot" }, import_react.createElement("button", {
			type: "button",
			className: "superworker-mini",
			onClick: props.close,
			disabled: busy
		}, t("common.cancel")), import_react.createElement("button", {
			type: "submit",
			className: "superworker-btn",
			disabled: busy
		}, t("notes.add"))));
	}
	function InstructionBook(props) {
		const t = useT();
		const { project } = props;
		const visible = props.showArchived ? project.instructions : project.instructions.filter((entry) => entry.standing);
		if (project.instructions.length === 0) return import_react.createElement("p", { className: "superworker-innone" }, t("notes.empty"));
		if (visible.length === 0) return import_react.createElement("p", { className: "superworker-innone" }, t("notes.empty-live"));
		const ordered = groupInstructions(project.cycles, visible).flatMap((group) => group.entries);
		const nameOf = (cycleId) => {
			const cycle = project.cycles.find((one) => one.id === cycleId);
			return cycle === void 0 ? cycleId : lineName(cycle.title, cycle.id);
		};
		return import_react.createElement("div", { className: "superworker-ins-stack" }, ordered.map((entry) => import_react.createElement(InstructionCard, {
			key: entry.id,
			entry,
			at: project.at,
			nameOf,
			onArchive: props.onArchive,
			onRevive: props.onRevive,
			onDelete: props.onDelete
		})));
	}
	function InstructionCard(props) {
		const t = useT();
		const { entry, at } = props;
		const moment = entry.inForce ? entry.saidAt : entry.closedAt ?? entry.saidAt;
		const mark = entry.inForce ? t("notes.state.live") : entry.standing ? t("notes.out-of-scope") : t("notes.archived-mark");
		const said = entry.inForce ? t("notes.said-at") : t("notes.said-mark", { mark });
		const day = dayLabel(t, dayParts(moment, at));
		return import_react.createElement("article", { className: `superworker-ins${entry.inForce ? "" : " is-out"}` }, import_react.createElement("div", { className: "superworker-ins-text" }, entry.text ?? ""), entry.note === void 0 ? null : import_react.createElement("div", { className: "superworker-ins-note" }, entry.note), import_react.createElement("div", { className: "superworker-ins-foot" }, import_react.createElement("span", {
			className: "superworker-ins-meta",
			title: `${said} ${timeOf(t, moment, at)}`
		}, import_react.createElement("span", { className: "superworker-tag" }, instructionScopeWord(t, entry, props.nameOf)), import_react.createElement("span", { className: "superworker-ins-mark" }, mark), day.length === 0 ? null : import_react.createElement("span", { className: "superworker-num" }, day)), import_react.createElement("span", { className: "superworker-ins-acts" }, entry.standing ? import_react.createElement("button", {
			type: "button",
			className: "superworker-mini",
			title: t("notes.archive.tip"),
			onClick: () => props.onArchive(entry.id)
		}, t("common.archive")) : import_react.createElement("button", {
			type: "button",
			className: "superworker-mini",
			title: t("notes.revive.tip"),
			onClick: () => props.onRevive(entry.id)
		}, t("common.revive")), import_react.createElement("button", {
			type: "button",
			className: "superworker-mini",
			title: t("notes.delete.tip"),
			onClick: () => props.onDelete(entry)
		}, t("common.delete")))));
	}
	//#endregion
	//#region src/client/pool-gauge.ts
	function gaugeOf(pool) {
		if (pool.weights === null) return null;
		if (pool.line === null) return null;
		if (pool.weight === null) return null;
		return {
			line: pool.line,
			total: pool.weight
		};
	}
	//#endregion
	//#region src/client/pool.tsx
	const SLOT = 6;
	const SLOTS = 2;
	const POOL_MIN = 320;
	const CASE_MIN = 360;
	const BAR_STEP = 16;
	function sevClass(severity) {
		return severity === void 0 ? "" : `is-${severity}`;
	}
	function SevChip(props) {
		const t = useT();
		const { issue } = props;
		if (issue.severity === void 0) return null;
		return import_react.createElement("span", {
			className: `superworker-sev ${sevClass(issue.severity)}`,
			title: issue.weight === null ? void 0 : t("pool.severity.tip", {
				severity: issue.severity,
				weight: issue.weight
			})
		}, issue.severity);
	}
	function IssuePool(props) {
		const t = useT();
		const { pool } = props.project;
		const gauge = gaugeOf(pool);
		const [picked, setPicked] = import_react.useState(null);
		const [folds, setFolds] = import_react.useState({});
		const splitRef = import_react.useRef(null);
		const gutterRef = import_react.useRef(null);
		const [left, setLeft] = import_react.useState(null);
		const [bar, setBar] = import_react.useState({
			min: POOL_MIN,
			max: POOL_MIN,
			now: POOL_MIN
		});
		const [dragging, setDragging] = import_react.useState(false);
		const openGroup = pool.groups.find((group) => group.key === "open");
		const closedGroups = pool.groups.filter((group) => group.key !== "open");
		const fallback = openGroup?.entries[0] ?? (props.showOtherStates ? closedGroups.find((group) => group.key === "acknowledged")?.entries[0] ?? closedGroups.find((group) => group.key === "resolved")?.entries[0] ?? closedGroups.find((group) => group.key === "rejected")?.entries[0] : void 0);
		const selected = pool.rows.find((row) => row.id === picked && (row.status === "open" || props.showOtherStates)) ?? fallback ?? null;
		const barAt = import_react.useCallback(() => {
			const split = splitRef.current;
			const gutter = gutterRef.current;
			if (split === null || gutter === null) return {
				now: POOL_MIN,
				max: POOL_MIN
			};
			const box = split.getBoundingClientRect();
			const handle = gutter.getBoundingClientRect();
			return {
				now: Math.round(handle.left - box.left),
				max: Math.max(POOL_MIN, Math.round(box.width - handle.width - CASE_MIN))
			};
		}, []);
		const paintBar = import_react.useCallback(() => {
			const at = barAt();
			setBar({
				min: POOL_MIN,
				max: at.max,
				now: left === null ? at.now : left
			});
		}, [barAt, left]);
		import_react.useEffect(() => {
			const onResize = () => {
				const at = barAt();
				if (left !== null && at.now > at.max) setLeft(at.max);
				else paintBar();
			};
			paintBar();
			window.addEventListener("resize", onResize);
			return () => window.removeEventListener("resize", onResize);
		}, [
			paintBar,
			barAt,
			left
		]);
		const clampBar = (to) => {
			const at = barAt();
			return Math.max(POOL_MIN, Math.min(Math.round(to), at.max));
		};
		const select = (id) => {
			setPicked(id);
		};
		const onRegisterKey = (event) => {
			const rows = [...event.currentTarget.querySelectorAll("button.superworker-reg-row[data-issue]")];
			if (rows.length === 0) return;
			const at = rows.indexOf(event.target);
			let next;
			if (event.key === "ArrowDown") next = rows[at + 1] ?? rows[0];
			else if (event.key === "ArrowUp") next = rows[at - 1] ?? rows[rows.length - 1];
			else if (event.key === "Home") next = rows[0];
			else if (event.key === "End") next = rows[rows.length - 1];
			if (next === void 0) return;
			event.preventDefault();
			next.focus();
			const id = next.getAttribute("data-issue");
			if (id !== null) setPicked(id);
		};
		const foldOf = (group) => folds[group.key] ?? (selected !== null && selected.status === group.key);
		if (pool.rows.length === 0) return import_react.createElement("p", { className: "superworker-innone" }, t(NOT_ENABLED_WORD));
		const splitStyle = left === null ? void 0 : { ["--superworker-left"]: `${String(left)}px` };
		return import_react.createElement("div", { className: `superworker-page${dragging ? " is-dragging" : ""}` }, import_react.createElement("section", { className: "superworker-band is-register" }, import_react.createElement("div", {
			className: "superworker-seg",
			role: "group",
			"aria-label": t("pool.detail-level.aria")
		}, import_react.createElement("button", {
			type: "button",
			className: "superworker-segbtn",
			"aria-pressed": !props.showOtherStates,
			title: t("pool.lean.tip", {
				state: issueWord(t, "open"),
				count: pool.census.open
			}),
			onClick: () => props.onShowOtherStates(false)
		}, t("pool.lean")), import_react.createElement("button", {
			type: "button",
			className: "superworker-segbtn",
			"aria-pressed": props.showOtherStates,
			title: otherStatesWord(t, pool),
			onClick: () => props.onShowOtherStates(true)
		}, t("pool.full"))), gauge === null ? null : import_react.createElement(Gauge, {
			pool,
			line: gauge.line,
			total: gauge.total
		}), import_react.createElement("div", { className: "superworker-count" }, pool.census.open > 0 ? import_react.createElement(Pill, {
			cls: "is-open",
			n: pool.census.open,
			label: issueWord(t, "open")
		}) : null, props.showOtherStates ? import_react.createElement(import_react.Fragment, null, pool.census.acknowledged > 0 ? import_react.createElement(Pill, {
			cls: "is-acknowledged",
			n: pool.census.acknowledged,
			label: issueWord(t, "acknowledged")
		}) : null, pool.census.rejected > 0 ? import_react.createElement(Pill, {
			cls: "is-rejected",
			n: pool.census.rejected,
			label: issueWord(t, "rejected")
		}) : null, pool.census.resolved > 0 ? import_react.createElement(Pill, {
			cls: "is-resolved",
			n: pool.census.resolved,
			label: issueWord(t, "resolved")
		}) : null) : pool.census.acknowledged + pool.census.rejected + pool.census.resolved > 0 ? import_react.createElement(Pill, {
			cls: "",
			n: pool.census.acknowledged + pool.census.rejected + pool.census.resolved,
			label: otherStatesWord(t, pool)
		}) : null)), import_react.createElement("div", {
			className: "superworker-split",
			id: "split",
			style: splitStyle,
			ref: splitRef
		}, import_react.createElement("div", {
			className: "superworker-register",
			id: "register",
			role: "region",
			"aria-label": t("pool.scroll.aria"),
			tabIndex: 0,
			onKeyDown: onRegisterKey
		}, pool.groups.map((group) => {
			if (group.key !== "open" && !props.showOtherStates) return null;
			if (group.key === "open") return import_react.createElement(import_react.Fragment, { key: group.key }, import_react.createElement(RegisterHead, { group }), group.entries.map((entry) => import_react.createElement(RegisterRow, {
				key: entry.id,
				issue: entry,
				current: entry.id === selected?.id,
				onPick: select
			})));
			const open = foldOf(group);
			return import_react.createElement(import_react.Fragment, { key: group.key }, import_react.createElement(RegisterHead, { group }), open ? group.entries.map((entry) => import_react.createElement(RegisterRow, {
				key: entry.id,
				issue: entry,
				current: entry.id === selected?.id,
				onPick: select
			})) : null, import_react.createElement("div", { className: "superworker-reg-row" }, import_react.createElement("span", { className: "superworker-lead" }), import_react.createElement("button", {
				type: "button",
				className: "superworker-fold",
				"aria-expanded": open,
				onClick: () => setFolds((table) => ({
					...table,
					[group.key]: !open
				}))
			}, open ? t("common.collapse") : t("common.expand-more", { count: group.count })), import_react.createElement("span", { className: "superworker-mod" })));
		})), import_react.createElement(Grip, {
			id: "gutter",
			className: "superworker-gutter",
			label: t("pool.grip.aria"),
			value: bar.now,
			min: bar.min,
			max: bar.max,
			clamp: clampBar,
			step: BAR_STEP,
			gripRef: gutterRef,
			onChange: setLeft,
			onDragging: setDragging
		}), import_react.createElement("aside", {
			className: "superworker-case",
			id: "case",
			role: "region",
			"aria-label": t("pool.case.aria"),
			tabIndex: 0
		}, selected === null ? null : import_react.createElement(CaseFile, { issue: selected }))));
	}
	function Gauge(props) {
		const t = useT();
		const { pool, line } = props;
		const units = Math.max(line, props.total);
		const blocks = [];
		for (const issue of pool.standing) {
			if (!issue.payable || issue.weight === null) continue;
			const weight = issue.weight;
			for (let at = 0; at < weight && blocks.length < units; at += 1) blocks.push({
				severity: issue.severity,
				carried: issue.status === "acknowledged",
				title: t("pool.weight.tip", {
					severity: issue.severity ?? "",
					weight: issue.weight,
					title: issue.title ?? ""
				})
			});
		}
		const [filled, setFilled] = import_react.useState(false);
		import_react.useEffect(() => {
			const frame = requestAnimationFrame(() => setFilled(true));
			return () => cancelAnimationFrame(frame);
		}, []);
		return import_react.createElement("div", {
			className: "superworker-gauge",
			id: "gauge",
			role: "group",
			"aria-label": t("pool.gauge.aria")
		}, import_react.createElement("div", {
			className: "superworker-scale",
			id: "scale",
			style: {
				gap: `${String(SLOTS)}px`,
				gridTemplateColumns: `repeat(${String(units)}, ${String(SLOT)}px)`
			}
		}, blocks.map((block, at) => import_react.createElement("i", {
			className: `superworker-block ${sevClass(block.severity)}${block.carried ? " is-carried" : ""}${filled && !block.carried ? " is-fill" : ""}`,
			key: `b${String(at)}`,
			title: block.title,
			style: { transitionDelay: `${String(Math.min(at, 24) * 6)}ms` }
		})), Array.from({ length: Math.max(0, units - blocks.length) }, (_, at) => import_react.createElement("i", {
			className: "superworker-block",
			key: `e${String(at)}`
		}))), import_react.createElement("i", {
			className: "superworker-line",
			style: { left: `${String(line * 8 - SLOTS)}px` },
			title: t("pool.policy-line.tip", { value: line })
		}));
	}
	function RegisterHead(props) {
		const t = useT();
		return import_react.createElement("div", { className: "superworker-reg-head" }, import_react.createElement("span", { className: "superworker-lead" }), import_react.createElement("span", { className: "superworker-reg-head-label" }, issueWord(t, props.group.key)));
	}
	function RegisterRow(props) {
		const { issue } = props;
		return import_react.createElement("button", {
			type: "button",
			className: `superworker-reg-row is-${issue.status}`,
			"data-issue": issue.id,
			"aria-current": props.current,
			onClick: () => props.onPick(issue.id)
		}, import_react.createElement("span", { className: "superworker-lead" }, import_react.createElement("i", { className: `superworker-cell is-${issue.status}` }), import_react.createElement(SevChip, { issue })), import_react.createElement("span", {
			className: "superworker-title",
			title: issue.title ?? ""
		}, issue.title ?? ""), issue.module === void 0 ? null : import_react.createElement("span", {
			className: "superworker-mod",
			title: issue.module
		}, issue.module));
	}
	function CaseFile(props) {
		const t = useT();
		const { issue } = props;
		return import_react.createElement(import_react.Fragment, null, import_react.createElement("div", { className: "superworker-case-head" }, import_react.createElement(SevChip, { issue }), import_react.createElement("h2", { className: "superworker-case-title" }, issue.title ?? "")), import_react.createElement("span", {
			className: "superworker-case-id",
			title: issue.id
		}, issue.id), issue.description === void 0 ? null : import_react.createElement(CaseSection, {
			label: t("pool.case.description"),
			body: prose(issue.description)
		}), issue.suggestion === void 0 ? null : import_react.createElement(CaseSection, {
			label: t("pool.case.suggestion"),
			body: prose(issue.suggestion)
		}), issue.files.length === 0 ? null : import_react.createElement("section", { className: "superworker-case-sec" }, import_react.createElement("h3", { className: "superworker-case-label" }, t("pool.case.locations")), import_react.createElement("ul", { className: "superworker-places" }, issue.files.map((file) => import_react.createElement("li", {
			className: "superworker-code",
			key: file,
			title: file
		}, file)))), issue.planPath === void 0 ? null : import_react.createElement(CaseSection, {
			label: t("pool.case.plan"),
			body: issue.planPath
		}));
	}
	function CaseSection(props) {
		return import_react.createElement("section", { className: "superworker-case-sec" }, import_react.createElement("h3", { className: "superworker-case-label" }, props.label), import_react.createElement("p", { className: "superworker-case-body" }, props.body));
	}
	function prose(said) {
		const pattern = /\*\*([^*]+)\*\*|`([^`]+)`/gu;
		const out = [];
		let at = 0;
		let found = pattern.exec(said);
		while (found !== null) {
			if (found.index > at) out.push(...proseLines(said.slice(at, found.index)));
			out.push(found[1] === void 0 ? import_react.createElement("code", {
				className: "superworker-inline-code",
				key: `c${String(at)}`
			}, found[2]) : import_react.createElement("strong", { key: `s${String(at)}` }, found[1]));
			at = found.index + found[0].length;
			found = pattern.exec(said);
		}
		if (at < said.length) out.push(...proseLines(said.slice(at)));
		return out;
	}
	function proseLines(said) {
		return said.split("\n").flatMap((line, at) => at === 0 ? [line] : [import_react.createElement("br", { key: `n${String(at)}` }), line]);
	}
	//#endregion
	//#region src/client/spark-rows.ts
	function visibleSparkRows(pool, showClosed) {
		return showClosed ? pool.rows : pool.rows.filter((row) => row.state === "open");
	}
	function hiddenSparkCount(pool, showClosed) {
		return pool.rows.length - visibleSparkRows(pool, showClosed).length;
	}
	function hasClosedSparks(pool) {
		return pool.census.promoted > 0 || pool.census.dropped > 0;
	}
	//#endregion
	//#region src/client/spark-jump.ts
	function sparkTargetOf(project, promotedTo) {
		if (project.nodeById[promotedTo] !== void 0) return {
			kind: "node",
			id: promotedTo
		};
		if (project.cycleById[promotedTo] !== void 0) return {
			kind: "cycle",
			id: promotedTo
		};
		return null;
	}
	//#endregion
	//#region src/client/spark.tsx
	function SparkForm(props) {
		const t = useT();
		const [title, setTitle] = import_react.useState("");
		const [note, setNote] = import_react.useState("");
		const box = import_react.useRef(null);
		import_react.useEffect(() => {
			if (props.open) box.current?.focus();
		}, [props.open]);
		const { busy, submit } = useCornerForm({
			filled: title.trim().length > 0,
			focus: () => box.current?.focus(),
			send: () => props.onAdd(title.trim(), note.trim()),
			clear: () => {
				setTitle("");
				setNote("");
			},
			close: props.close
		});
		return import_react.createElement("form", {
			className: "superworker-ofab-form superworker-unfold",
			onSubmit: (event) => {
				event.preventDefault();
				submit();
			}
		}, import_react.createElement("input", {
			ref: box,
			type: "text",
			className: "superworker-textin",
			placeholder: t("spark.title.placeholder"),
			"aria-label": t("spark.title.aria"),
			autoComplete: "off",
			value: title,
			disabled: busy,
			onChange: (event) => setTitle(event.target.value)
		}), import_react.createElement("textarea", {
			className: "superworker-textin superworker-ofab-words",
			placeholder: t("spark.note.placeholder"),
			"aria-label": t("spark.note.aria"),
			autoComplete: "off",
			value: note,
			disabled: busy,
			onChange: (event) => setNote(event.target.value)
		}), import_react.createElement("div", { className: "superworker-ofab-foot" }, import_react.createElement("button", {
			type: "button",
			className: "superworker-mini",
			onClick: props.close,
			disabled: busy
		}, t("common.cancel")), import_react.createElement("button", {
			type: "submit",
			className: "superworker-btn",
			disabled: busy
		}, t("spark.add"))));
	}
	function SparkCard(props) {
		const t = useT();
		const { row } = props;
		const target = row.state === "promoted" && row.promotedTo !== void 0 ? sparkTargetOf(props.project, row.promotedTo) : null;
		const tail = row.state === "promoted" && row.promotedTo !== void 0 ? import_react.createElement("span", {
			className: "superworker-spark-to",
			title: target === null ? row.promotedTo : void 0
		}, target === null ? row.promotedTo : import_react.createElement("button", {
			type: "button",
			className: "superworker-spark-go",
			title: t("spark.to.tip", { target: row.promotedTo }),
			onClick: () => props.onOpen(target)
		}, row.promotedTo)) : row.state === "open" ? import_react.createElement("span", { className: "superworker-spark-acts" }, import_react.createElement("button", {
			type: "button",
			className: "superworker-mini",
			title: t("spark.drop.tip"),
			onClick: () => props.onDrop(row.id)
		}, t("spark.drop"))) : null;
		const day = dayLabel(t, dayParts(row.createdAt, props.at));
		return import_react.createElement("article", { className: `superworker-spark-card is-${row.state}` }, import_react.createElement("div", { className: "superworker-spark-title" }, row.title ?? ""), row.note === void 0 ? null : import_react.createElement("div", { className: "superworker-spark-note" }, row.note), import_react.createElement("div", { className: "superworker-spark-foot" }, import_react.createElement("span", { className: "superworker-spark-meta" }, import_react.createElement("span", { className: "superworker-spark-state" }, sparkWord(t, row.state)), day.length === 0 ? null : import_react.createElement("span", { className: "superworker-num" }, day)), tail));
	}
	function SparkPool(props) {
		const t = useT();
		const pool = props.project.sparks;
		const rows = visibleSparkRows(pool, props.showClosed);
		const hidden = hiddenSparkCount(pool, props.showClosed);
		const corner = import_react.createElement(LaunchCorner, { pinLabel: t("spark.launch.pin") }, (close, open) => import_react.createElement(SparkForm, {
			onAdd: props.onAdd,
			close,
			open
		}));
		if (pool.rows.length === 0) return import_react.createElement(import_react.Fragment, null, import_react.createElement("div", { className: "superworker-spark" }, corner), import_react.createElement("p", { className: "superworker-innone" }, t("spark.empty")));
		return import_react.createElement("div", { className: "superworker-spark" }, hasClosedSparks(pool) ? import_react.createElement("section", { className: "superworker-band is-spark" }, import_react.createElement("div", {
			className: "superworker-seg",
			role: "group",
			"aria-label": t("spark.detail-level.aria")
		}, import_react.createElement("button", {
			type: "button",
			className: "superworker-segbtn",
			"aria-pressed": !props.showClosed,
			title: t("spark.lean.tip", {
				state: sparkWord(t, "open"),
				count: pool.census.open
			}),
			onClick: () => props.onShowClosed(false)
		}, t("pool.lean")), import_react.createElement("button", {
			type: "button",
			className: "superworker-segbtn",
			"aria-pressed": props.showClosed,
			title: closedSparksWord(t, pool.census),
			onClick: () => props.onShowClosed(true)
		}, t("pool.full"))), import_react.createElement("div", { className: "superworker-count" }, pool.census.open > 0 ? import_react.createElement(Pill, {
			cls: "is-open",
			n: pool.census.open,
			label: sparkWord(t, "open")
		}) : null, props.showClosed ? import_react.createElement(import_react.Fragment, null, pool.census.promoted > 0 ? import_react.createElement(Pill, {
			cls: "is-promoted",
			n: pool.census.promoted,
			label: sparkWord(t, "promoted")
		}) : null, pool.census.dropped > 0 ? import_react.createElement(Pill, {
			cls: "is-dropped",
			n: pool.census.dropped,
			label: sparkWord(t, "dropped")
		}) : null) : hidden > 0 ? import_react.createElement(Pill, {
			cls: "",
			n: hidden,
			label: closedSparksWord(t, pool.census)
		}) : null)) : null, import_react.createElement("div", { className: "superworker-scroll" }, import_react.createElement("div", {
			className: `superworker-spark-grid${rows.length <= 1 ? " is-single" : ""}`,
			"aria-label": t("spark.list.aria")
		}, rows.map((row) => import_react.createElement(SparkCard, {
			key: row.id,
			row,
			project: props.project,
			at: props.project.at,
			onDrop: props.onDrop,
			onOpen: props.onOpen
		})))), corner);
	}
	//#endregion
	//#region src/client/panel.tsx
	const NO_NOTES = Object.freeze({});
	const NO_CLAIMS = Object.freeze({});
	const NO_TICKETS = Object.freeze({});
	const NO_SESSIONS = new Set();
	function usePreference(stored) {
		const [local, setLocal] = import_react.useState(stored);
		import_react.useEffect(() => {
			setLocal(stored);
		}, [stored]);
		return [local, setLocal];
	}
	function useView(seeded) {
		const [held, setHeld] = import_react.useState(seeded);
		const picked = import_react.useRef(false);
		import_react.useEffect(() => {
			if (!picked.current) setHeld(seeded);
		}, [seeded]);
		return [held, import_react.useCallback((next) => {
			picked.current = true;
			setHeld(next);
		}, [])];
	}
	function useRowOrder(seeded) {
		const [held, setHeld] = import_react.useState(seeded);
		const moved = import_react.useRef(false);
		import_react.useEffect(() => {
			if (!moved.current) setHeld(seeded);
		}, [seeded]);
		return [held, import_react.useCallback((next) => {
			moved.current = true;
			setHeld(next);
		}, [])];
	}
	function SuperworkerPanel(props) {
		const { port, sessionId, openSession, knownSessions } = props;
		const t = useT();
		const workspaceStore = props.workspaces ?? NO_WORKSPACES;
		const items = import_react.useSyncExternalStore(workspaceStore.subscribe, workspaceStore.getSnapshot, workspaceStore.getSnapshot).items;
		const mine = import_react.useMemo(() => workspaceOf(items, sessionId), [items, sessionId]);
		const [pickedSpace, setPickedSpace] = import_react.useState(void 0);
		const chosen = import_react.useMemo(() => {
			if (pickedSpace === void 0) return mine;
			if (pickedSpace === null) return void 0;
			return items.find((item) => item.workspaceId === pickedSpace) ?? mine;
		}, [
			pickedSpace,
			mine,
			items
		]);
		const workspaceRoot = chosen?.path ?? "";
		const pickedNone = pickedSpace === null && mine !== void 0;
		const store = props.prefs ?? DEFAULT_SOURCE;
		const preferences = import_react.useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
		const stored = preferences.prefs;
		const [tab, setTab] = useView(stored.tab);
		const disabledViews = import_react.useMemo(() => disabledViewsOf(stored.disabledPlugins), [stored.disabledPlugins]);
		const effectiveTab = disabledViews.has(tab) ? "overview" : tab;
		const [pinned, setRow] = useRowOrder(stored.pinned);
		const visiblePinned = import_react.useMemo(() => pinnedOrder(pinned, disabledViews), [pinned, disabledViews]);
		const [nodeMode, setNodeMode] = usePreference(stored.nodeMode);
		const [overviewMode, setOverviewMode] = usePreference(stored.overviewMode);
		const [mapLens, setMapLens] = usePreference(stored.mapLens);
		const [otherStates, setOtherStates] = usePreference(stored.otherStates);
		const [closedSparks, setClosedSparks] = usePreference(stored.closedSparks);
		const [archived, setArchived] = usePreference(stored.archived);
		const [cfgWidth, setCfgWidth] = usePreference(stored.configWidth);
		const [load, setLoad] = import_react.useState({ phase: "loading" });
		const [notes, setNotes] = import_react.useState(NO_NOTES);
		const [birthplaces, setBirthplaces] = import_react.useState(NO_NOTES);
		const [claims, setClaims] = import_react.useState(NO_CLAIMS);
		const [tickets, setTickets] = import_react.useState(NO_TICKETS);
		const [alive, setAlive] = import_react.useState(null);
		const [sessionsRead, setSessionsRead] = import_react.useState(false);
		const windows = props.windows ?? NO_WINDOWS;
		const events = import_react.useSyncExternalStore(windows.subscribe, windows.getSnapshot, windows.getSnapshot);
		const live = import_react.useSyncExternalStore(windows.subscribe, windows.getLive, windows.getLive);
		const [at, setAt] = import_react.useState(() => new Date());
		const [now, setNow] = import_react.useState(() => Date.now());
		const [tick, setTick] = import_react.useState(0);
		const [note, setNote] = import_react.useState(null);
		const [deleting, setDeleting] = import_react.useState(null);
		const [coreGuideVersion, setCoreGuideVersion] = usePreference(guideVersionOf(stored, CORE_GUIDE_ID));
		const [guideDoor, setGuideDoor] = import_react.useState(false);
		const [guideGlobalReading, setGuideGlobalReading] = import_react.useState(null);
		const [guideGlobalTick, setGuideGlobalTick] = import_react.useState(0);
		const guideMemory = preferences.status === "loading" ? "pending" : preferences.status === "ready" ? "answer" : preferences.settled || props.prefs === void 0 ? "default" : "pending";
		const guideRemembers = guideMemory === "answer" && preferences.writable;
		const [guideReady, setGuideReady] = import_react.useState(false);
		const [openingNode, setOpeningNode] = import_react.useState(null);
		const [consulting, setConsulting] = import_react.useState(false);
		import_react.useEffect(() => {
			if (sessionId === void 0 || sessionId.length === 0) {
				setLoad({ phase: "no-session" });
				return;
			}
			if (pickedNone) return void 0;
			let live = true;
			setLoad((held) => held.phase === "ok" ? held : { phase: "loading" });
			const off = port.watch(sessionId, workspaceRoot, (frame) => {
				if (!live) return;
				setAt(new Date(frame.at));
				setNow(frame.at);
				if (frame.reading !== null) setLoad({
					phase: "ok",
					reading: frame.reading,
					space: frame.workspaceRoot
				});
				else if (frame.failure !== void 0) setLoad({
					phase: "failed",
					failure: {
						code: "transport-failed",
						...frame.failure.detail !== void 0 ? { detail: frame.failure.detail } : {}
					}
				});
				if (frame.sessions === null) {
					setNotes(NO_NOTES);
					setBirthplaces(NO_NOTES);
					setClaims(NO_CLAIMS);
					setTickets(NO_TICKETS);
					setAlive(null);
					setSessionsRead(false);
					return;
				}
				setNotes(readSessions(frame.sessions.notes));
				setBirthplaces(readBirthplaces(frame.sessions.notes));
				setClaims(frame.sessions.claims);
				setTickets(frame.sessions.tickets ?? NO_TICKETS);
				setAlive(frame.sessions.alive === null ? null : new Set(frame.sessions.alive));
				setSessionsRead(true);
			});
			return () => {
				live = false;
				off();
			};
		}, [
			port,
			sessionId,
			workspaceRoot,
			tick,
			pickedNone
		]);
		const cellGo = import_react.useMemo(() => {
			if (openSession === void 0) return null;
			const known = knownSessions ?? NO_SESSIONS;
			return {
				targetOf: (node) => {
					const session = birthplaces[node.id] ?? notes[node.id] ?? node.session;
					return session !== void 0 && session.length > 0 && known.has(session) ? session : null;
				},
				open: openSession
			};
		}, [
			birthplaces,
			notes,
			knownSessions,
			openSession
		]);
		const windowGo = import_react.useMemo(() => {
			if (openSession === void 0) return null;
			const known = knownSessions ?? NO_SESSIONS;
			return {
				targetOf: (session) => session.length > 0 && known.has(session) ? session : null,
				open: openSession
			};
		}, [knownSessions, openSession]);
		const reading = load.phase === "ok" ? load.reading : null;
		const pageSpace = load.phase === "ok" ? load.space ?? "" : "";
		const project = import_react.useMemo(() => reading === null ? null : readProject({
			nodes: reading.nodes,
			cycles: reading.cycles,
			instructions: reading.instructions,
			issues: reading.issues,
			sparks: reading.sparks,
			poolWeights: reading.poolWeights ?? null,
			at
		}), [reading, at]);
		const knownHere = import_react.useMemo(() => {
			const held = props.sessions ?? {};
			return new Set(Object.keys(held.byId ?? {}));
		}, [props.sessions]);
		const stranded = import_react.useMemo(() => {
			const out = {};
			for (const node of project?.nodes ?? []) {
				const cycleId = strandedCycleOf(node, claims, notes, alive, knownHere);
				if (cycleId !== null) out[node.id] = cycleId;
			}
			return out;
		}, [
			project,
			claims,
			notes,
			alive,
			knownHere
		]);
		const noNodes = project !== null && project.nodes.length === 0;
		const judgement = import_react.useMemo(() => {
			if (reading === null) return void 0;
			return readJudgement({
				sessions: notes,
				nodes: project?.nodeById ?? {},
				stranded,
				handed: tickets,
				panelSession: sessionId
			});
		}, [
			reading,
			notes,
			project,
			stranded,
			tickets,
			sessionId
		]);
		const [pickedLeg, setPickedLeg] = import_react.useState(null);
		import_react.useEffect(() => {
			setPickedLeg(null);
		}, [workspaceRoot]);
		const overview = import_react.useMemo(() => {
			if (reading === null) return null;
			return readOverview({
				sessions: props.sessions ?? {},
				ownSession: props.ownSession,
				shownSession: pickedLeg ?? void 0,
				pipelineSessions: Object.values(notes),
				events,
				live,
				judgement,
				nodes: reading.nodes,
				capacity: READING_CAPACITY,
				at: at.getTime()
			});
		}, [
			reading,
			events,
			live,
			judgement,
			props.sessions,
			props.ownSession,
			pickedLeg,
			notes,
			at
		]);
		import_react.useEffect(() => {
			if (pickedLeg === null || overview === null) return;
			if (overview.legs.some((one) => one.id === pickedLeg)) return;
			setPickedLeg(null);
		}, [pickedLeg, overview]);
		const emptyKind = overview === null || overview.main !== null || !sessionsRead ? null : noNodes ? "no-nodes" : Object.keys(notes).length === 0 ? "no-session" : "no-window";
		const idleInHand = emptyKind !== "no-window" || project === null ? 0 : project.nodes.filter((one) => one.running).length;
		const emptySaid = emptyKind === null ? null : overviewEmptySaid(t, emptyKind, idleInHand);
		const watchIds = import_react.useMemo(() => {
			const out = new Set();
			const main = overview?.main?.id;
			if (main !== void 0) out.add(main);
			for (const one of overview?.children ?? []) out.add(one.id);
			for (const leg of overview?.legs ?? []) out.add(leg.id);
			for (const id of overview?.mainChildIds ?? []) out.add(id);
			for (const id of owedSessions(judgement)) out.add(id);
			return [...out];
		}, [overview, judgement]);
		import_react.useEffect(() => {
			if (tab !== "overview" || overview === null) {
				windows.watch([]);
				return;
			}
			windows.watch(watchIds);
		}, [
			windows,
			watchIds,
			overview,
			tab
		]);
		import_react.useEffect(() => () => windows.watch([]), [windows]);
		const runningShown = overview !== null && (overview.main !== null && overview.main.settled !== true || overview.children.some((one) => one.settled !== true));
		import_react.useEffect(() => {
			if (!runningShown) return void 0;
			const timer = setInterval(() => setNow(Date.now()), 1e3);
			return () => clearInterval(timer);
		}, [runningShown]);
		const onWrite = import_react.useCallback((run) => {
			setNote(null);
			return writeToNote(run, {
				note: (next) => setNote(next),
				after: (landed) => {
					if (landed) setTick((value) => value + 1);
				}
			});
		}, []);
		const consult = import_react.useCallback((open) => {
			if (consulting) return;
			setConsulting(true);
			setNote(null);
			const opened = open();
			opened.then((outcome) => {
				if (outcome.ok && outcome.session !== void 0) openSession?.(outcome.session);
			}, () => void 0);
			writeToNote(() => opened, { note: (next) => setNote(next) }).finally(() => setConsulting(false));
		}, [consulting, openSession]);
		const consultMigration = import_react.useCallback(() => {
			consult(() => port.consultMigration(sessionId ?? "", workspaceRoot));
		}, [
			consult,
			port,
			sessionId,
			workspaceRoot
		]);
		const consultRoute = import_react.useCallback(() => {
			consult(() => port.consultRoute(sessionId ?? "", workspaceRoot));
		}, [
			consult,
			port,
			sessionId,
			workspaceRoot
		]);
		const consultConduct = import_react.useCallback(() => {
			consult(() => port.consultConduct(sessionId ?? "", workspaceRoot));
		}, [
			consult,
			port,
			sessionId,
			workspaceRoot
		]);
		const consultUnassigned = import_react.useCallback(() => {
			consult(() => port.consultUnassigned(sessionId ?? "", workspaceRoot));
		}, [
			consult,
			port,
			sessionId,
			workspaceRoot
		]);
		const runnable = project !== null && project.nodes.some((node) => node.state === "todo");
		const prefNote = import_react.useRef(null);
		const keep = import_react.useCallback((field, value) => {
			store.write(field, value).then((accepted) => {
				const said = accepted ? null : {
					kind: "failure",
					failure: { code: store.getSnapshot().refused ? "settings-refused" : "settings-unwritable" }
				};
				const was = prefNote.current;
				prefNote.current = said;
				if (said === null) setNote((held) => held === was ? null : held);
				else setNote(said);
			}, () => void 0);
		}, [store]);
		const pickView = import_react.useCallback((id) => {
			setTab(id);
			keep(PANEL_PREF_FIELDS.lastTab, id);
		}, [keep]);
		const storedCoreVersion = guideVersionOf(stored, CORE_GUIDE_ID);
		const guideOpen = guideDoor || guideReady && guideMemory !== "pending" && (guideMemory === "default" || storedCoreVersion < 2) && coreGuideVersion < 2;
		import_react.useEffect(() => {
			if (storedCoreVersion >= 1) clearLegacyGuideSeen();
			if (guideReady || guideMemory === "pending") return;
			if (storedCoreVersion === 0 && readLegacyGuideSeen()) {
				setCoreGuideVersion(1);
				if (guideRemembers) keep(PANEL_PREF_FIELDS.guideVersions, {
					...stored.guideVersions,
					[CORE_GUIDE_ID]: 1
				});
			}
			setGuideReady(true);
		}, [
			guideReady,
			guideMemory,
			guideRemembers,
			storedCoreVersion,
			stored.guideVersions,
			keep,
			setCoreGuideVersion
		]);
		import_react.useEffect(() => {
			if (!guideOpen || port.source === "none") {
				setGuideGlobalReading(null);
				return;
			}
			let live = true;
			port.readGlobalConfig(sessionId ?? "", workspaceRoot).then((reading) => {
				if (live) setGuideGlobalReading(reading);
			}, () => {
				if (live) setGuideGlobalReading(null);
			});
			return () => {
				live = false;
			};
		}, [
			guideOpen,
			port,
			sessionId,
			workspaceRoot,
			guideGlobalTick
		]);
		const closeGuide = import_react.useCallback(() => {
			setGuideDoor(false);
			setCoreGuideVersion(2);
			clearLegacyGuideSeen();
			if (guideRemembers) keep(PANEL_PREF_FIELDS.guideVersions, {
				...stored.guideVersions,
				[CORE_GUIDE_ID]: 2
			});
		}, [
			keep,
			setCoreGuideVersion,
			guideRemembers,
			stored.guideVersions
		]);
		const startFromGuide = import_react.useCallback(() => {
			closeGuide();
			consultRoute();
		}, [closeGuide, consultRoute]);
		const onGuidePreset = import_react.useCallback((name) => {
			onWrite(() => port.applyGlobalPreset(sessionId ?? "", workspaceRoot, name)).then(() => {
				setGuideGlobalTick((round) => round + 1);
			});
		}, [
			onWrite,
			port,
			sessionId,
			workspaceRoot
		]);
		const putRow = import_react.useCallback((next) => {
			setRow(next);
			keep(PANEL_PREF_FIELDS.pinnedTabs, [...next]);
		}, [keep]);
		const pinTab = import_react.useCallback((id) => {
			const next = pinView(pinned, id);
			if (next !== pinned) putRow(next);
		}, [pinned, putRow]);
		const unpinTab = import_react.useCallback((id) => {
			const next = unpinView(pinned, id);
			if (next !== pinned) putRow(next);
		}, [pinned, putRow]);
		const moveTab = import_react.useCallback((from, target, side) => {
			const next = moveView(pinned, from, target, side);
			if (next !== pinned) putRow(next);
		}, [pinned, putRow]);
		const behind = import_react.useRef(null);
		const pressSettings = import_react.useCallback(() => {
			if (tab === "config") {
				pickView(behind.current ?? pinned[0] ?? DEFAULT_PREFS.tab);
				return;
			}
			behind.current = tab;
			pickView("config");
		}, [
			pickView,
			pinned,
			tab
		]);
		const pickOtherStates = import_react.useCallback((on) => {
			setOtherStates(on);
			keep(PANEL_PREF_FIELDS.showOtherStates, on);
		}, [keep]);
		const pickClosedSparks = import_react.useCallback((on) => {
			setClosedSparks(on);
			keep(PANEL_PREF_FIELDS.showClosedSparks, on);
		}, [keep]);
		const pickArchived = import_react.useCallback((on) => {
			setArchived(on);
			keep(PANEL_PREF_FIELDS.showArchived, on);
		}, [keep]);
		const pickNodeMode = import_react.useCallback((mode) => {
			setNodeMode(mode);
			keep(PANEL_PREF_FIELDS.nodeMode, mode);
		}, [keep, setNodeMode]);
		const pickMapLens = import_react.useCallback((lens) => {
			setMapLens(lens);
			keep(PANEL_PREF_FIELDS.mapLens, lens);
		}, [keep, setMapLens]);
		const pickOverviewMode = import_react.useCallback((mode) => {
			setOverviewMode(mode);
			keep(PANEL_PREF_FIELDS.overviewMode, mode);
		}, [keep, setOverviewMode]);
		const [jump, setJump] = import_react.useState(null);
		const openSparkTarget = import_react.useCallback((target) => {
			setJump(target);
			pickNodeMode("map");
			pickView("nodes");
		}, [pickNodeMode, pickView]);
		const openTopology = import_react.useCallback((cycleId) => {
			pickNodeMode("map");
			setJump({
				kind: "cycle",
				id: cycleId
			});
			pickView("nodes");
		}, [pickNodeMode, pickView]);
		const noRecord = reading !== null && everySourceIs(reading, "missing");
		const nothing = pickedNone ? t("panel.ungrouped-empty") : load.phase === "no-session" ? t("panel.no-session") : load.phase === "failed" ? failureWord(t, load.failure) : noRecord ? t("panel.no-record") : reading !== null && everySourceIs(reading, "unusable") ? t("panel.unreadable") : null;
		const legacy = reading !== null ? legacyNoticeWords(t, reading) : null;
		const pageBox = import_react.useRef(null);
		import_react.useLayoutEffect(() => {
			const el = pageBox.current;
			if (el === null) return void 0;
			const readBand = () => {
				if (el.closest("[data-sidebar-drawer]") !== null && el.closest("[data-global-panel]") !== null) el.setAttribute("data-shell-band", "");
				else el.removeAttribute("data-shell-band");
			};
			readBand();
			if (typeof MutationObserver === "undefined") return void 0;
			const watcher = new MutationObserver(readBand);
			watcher.observe(document.body, {
				attributes: true,
				subtree: true,
				attributeFilter: ["data-sidebar-drawer", "data-global-panel"]
			});
			return () => watcher.disconnect();
		}, []);
		return import_react.createElement("div", {
			className: "superworker-page",
			ref: pageBox
		}, import_react.createElement("header", { className: "superworker-head" }, import_react.createElement("div", { className: "superworker-head-left" }, import_react.createElement("div", { className: "superworker-head-top" }, import_react.createElement("span", { className: "superworker-brand" }, t("brand.mark")), items.length === 0 ? null : import_react.createElement("span", { className: "superworker-pick" }, import_react.createElement("select", {
			"aria-label": t("workspace.aria"),
			value: chosen?.workspaceId ?? "",
			onChange: (event) => setPickedSpace(event.target.value.length === 0 ? null : event.target.value)
		}, items.map((item) => import_react.createElement("option", {
			key: item.workspaceId,
			value: item.workspaceId
		}, item.title)), import_react.createElement("option", { value: "" }, t("workspace.ungrouped")))))), import_react.createElement("div", { className: "superworker-head-right" }, import_react.createElement(GuideDoor, {
			active: guideOpen,
			onPress: () => setGuideDoor((open) => !open)
		}), (nothing === null || noRecord) && legacy === null ? import_react.createElement(SettingsDoor, {
			active: effectiveTab === "config",
			onPress: pressSettings
		}) : null), (nothing === null || noRecord) && legacy === null ? import_react.createElement(TabRow, {
			order: visiblePinned,
			disabled: disabledViews,
			active: effectiveTab,
			onPick: pickView,
			onPin: pinTab,
			onUnpin: unpinTab,
			onMove: moveTab
		}) : null), legacy !== null ? import_react.createElement(LegacyNotice, {
			notice: legacy,
			busy: consulting,
			onConsult: consultMigration
		}) : nothing === null ? import_react.createElement("div", { className: "superworker-stage" }, import_react.createElement("div", {
			className: "superworker-frame is-fill",
			id: "frame"
		}, import_react.createElement(PaneFrame, {
			id: "overview",
			active: effectiveTab === "overview",
			noNodes: false,
			fill: true,
			className: "superworker-ohost superworker-corner-host"
		}, overview === null ? null : emptySaid === null ? import_react.createElement(OverviewPane, {
			key: pageSpace,
			reading: overview,
			now,
			go: windowGo,
			pick: setPickedLeg,
			mode: overviewMode,
			onMode: pickOverviewMode
		}) : import_react.createElement(OverviewEmptyStage, { said: emptySaid }), import_react.createElement(OverviewLaunch, {
			runnable,
			busy: consulting,
			onRoute: consultRoute,
			onConduct: consultConduct
		})), import_react.createElement(BoardPane, {
			active: effectiveTab === "nodes",
			noNodes,
			project,
			mode: nodeMode,
			onMode: pickNodeMode,
			lens: mapLens,
			onLens: pickMapLens,
			go: cellGo,
			stranded,
			onRefresh: () => setTick((value) => value + 1),
			openingNode,
			onOpenNode: (nodeId, cycle) => {
				if (openingNode === nodeId) return;
				setOpeningNode(nodeId);
				onWrite(() => port.openNodeSession(sessionId ?? "", workspaceRoot, cycle, nodeId)).finally(() => setOpeningNode(null));
			},
			consulting,
			onConsultUnassigned: consultUnassigned,
			onTopology: openTopology,
			jump
		}), import_react.createElement(NotesPane, {
			active: effectiveTab === "notes",
			noNodes,
			project,
			showArchived: archived,
			onShowArchived: pickArchived,
			onAdd: (text, scope, cycle) => onWrite(() => port.say(sessionId ?? "", workspaceRoot, text, scope, cycle)),
			onArchive: (id) => {
				onWrite(() => port.write("archive", sessionId ?? "", workspaceRoot, id));
			},
			onRevive: (id) => {
				onWrite(() => port.write("revive", sessionId ?? "", workspaceRoot, id));
			},
			onDelete: (instruction) => setDeleting(instruction)
		}), import_react.createElement(PaneFrame, {
			id: "issue",
			active: effectiveTab === "issue",
			noNodes: false,
			className: "is-frame is-embed superworker-issue",
			fill: true
		}, project === null ? null : import_react.createElement(IssuePool, {
			project,
			showOtherStates: otherStates,
			onShowOtherStates: pickOtherStates
		})), import_react.createElement(PaneFrame, {
			id: "spark",
			active: effectiveTab === "spark",
			noNodes: false,
			className: "is-frame superworker-spark superworker-corner-host",
			fill: true
		}, project === null ? null : import_react.createElement(SparkPool, {
			project,
			showClosed: closedSparks,
			onShowClosed: pickClosedSparks,
			onAdd: (title, note) => onWrite(() => port.addSpark(sessionId ?? "", workspaceRoot, title, note)),
			onDrop: (id) => {
				onWrite(() => port.dropSpark(sessionId ?? "", workspaceRoot, id));
			},
			onOpen: openSparkTarget
		})), import_react.createElement(ConfigPane, {
			port,
			sessionId: sessionId ?? "",
			workspaceRoot,
			noNodes,
			active: effectiveTab === "config",
			cycles: project?.cycles ?? [],
			disabledPlugins: stored.disabledPlugins,
			onNote: setNote,
			width: cfgWidth,
			onWidth: setCfgWidth,
			onWidthCommit: (px) => keep(PANEL_PREF_FIELDS.configWidth, px)
		}))) : import_react.createElement("div", { className: "superworker-none" }, import_react.createElement("p", null, nothing), noRecord ? import_react.createElement(import_react.Fragment, null, import_react.createElement("button", {
			type: "button",
			className: "superworker-btn",
			disabled: consulting,
			onClick: consultRoute
		}, t("panel.no-record.start")), import_react.createElement(OverviewLaunch, {
			runnable: false,
			busy: consulting,
			onRoute: consultRoute,
			onConduct: consultConduct
		})) : null), note === null ? null : import_react.createElement("p", { className: "superworker-innone" }, note.kind === "said" ? note.text : failureWord(t, note.failure)), guideOpen ? import_react.createElement(TourDialog, {
			canStart: workspaceRoot !== "" && !pickedNone,
			busy: consulting,
			canPreset: !pickedNone,
			globalReading: guideGlobalReading,
			onPreset: onGuidePreset,
			onStart: startFromGuide,
			onSkip: closeGuide
		}) : null, deleting === null ? null : import_react.createElement(DeleteConfirm, {
			instruction: deleting,
			said: deleting.text ?? "",
			onCancel: () => setDeleting(null),
			onConfirm: () => {
				const id = deleting.id;
				setDeleting(null);
				onWrite(() => port.write("remove", sessionId ?? "", workspaceRoot, id));
			}
		}));
	}
	//#endregion
	//#region src/client/sessions-view.ts
	function sessionsSnapshotOf(useSessions) {
		if (typeof useSessions !== "function") return void 0;
		return useSessions((state) => state);
	}
	function currentSessionOf(snapshot) {
		if (typeof snapshot !== "object" || snapshot === null) return void 0;
		const held = snapshot;
		for (const value of [
			held.selectedId,
			held.currentId,
			held.activeId
		]) if (typeof value === "string" && value.length > 0) return value;
		if (typeof held.byId === "object" && held.byId !== null) {
			const current = Object.values(held.byId).find((session) => {
				const held = session?.retainedBy?.mainView;
				return typeof held === "number" && held > 0;
			});
			if (typeof current?.id === "string" && current.id.length > 0) return current.id;
		}
		if (Array.isArray(held.ids)) {
			const first = held.ids.find((id) => typeof id === "string" && id.length > 0);
			if (first !== void 0) return first;
		}
	}
	function knownSessionsOf(snapshot) {
		const known = new Set();
		if (typeof snapshot !== "object" || snapshot === null) return known;
		const held = snapshot;
		if (Array.isArray(held.ids)) {
			for (const id of held.ids) if (typeof id === "string" && id.length > 0) known.add(id);
		}
		if (typeof held.byId === "object" && held.byId !== null) {
			for (const id of Object.keys(held.byId)) if (id.length > 0) known.add(id);
		}
		return known;
	}
	//#endregion
	//#region src/client/standalone.ts
	function mountSuperworkerPanel(mount) {
		const { container, locale, ...props } = mount;
		const root = (0, import_client.createRoot)(container);
		root.render(import_react.createElement(LocaleProvider, { source: locale }, import_react.createElement(SuperworkerPanel, props)));
		return { unmount: () => root.unmount() };
	}
	//#endregion
	exports.DEFAULT_PREFS = DEFAULT_PREFS;
	exports.FALLBACK_LOCALE = FALLBACK_LOCALE;
	exports.NO_WINDOWS = NO_WINDOWS;
	exports.NO_WORKSPACES = NO_WORKSPACES;
	exports.PANEL_PREF_FIELDS = PANEL_PREF_FIELDS;
	exports.SuperworkerPanel = SuperworkerPanel;
	exports.VIEW_IDS = VIEW_IDS;
	exports.WORD_TABLES = WORD_TABLES;
	exports.currentSessionOf = currentSessionOf;
	exports.en = en;
	exports.knownSessionsOf = knownSessionsOf;
	exports.mountSuperworkerPanel = mountSuperworkerPanel;
	exports.sessionsSnapshotOf = sessionsSnapshotOf;
	exports.workspaceOf = workspaceOf;
	exports.zh = zh;
	return exports;
})({});
