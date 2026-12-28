// Модуль asyncio из MicroPython 1.29 (extmod/asyncio), собранный в один файл. Сетевых потоков в нём нет: у Pico 2 без Wi-Fi они не нужны.
// Copyright (c) 2019-2022 Damien P. George, лицензия MIT.
export const ASYNCIO = `from time import ticks_ms as ticks, ticks_diff, ticks_add, sleep_ms as sleep_
import sys
__version__ = (3, 0, 0)
def ph_meld(h1, h2):
    if h1 is None:
        return h2
    if h2 is None:
        return h1
    lt = ticks_diff(h1.ph_key, h2.ph_key) < 0
    if lt:
        if h1.ph_child is None:
            h1.ph_child = h2
        else:
            h1.ph_child_last.ph_next = h2
        h1.ph_child_last = h2
        h2.ph_next = None
        h2.ph_rightmost_parent = h1
        return h1
    else:
        h1.ph_next = h2.ph_child
        h2.ph_child = h1
        if h1.ph_next is None:
            h2.ph_child_last = h1
            h1.ph_rightmost_parent = h2
        return h2
def ph_pairing(child):
    heap = None
    while child is not None:
        n1 = child
        child = child.ph_next
        n1.ph_next = None
        if child is not None:
            n2 = child
            child = child.ph_next
            n2.ph_next = None
            n1 = ph_meld(n1, n2)
        heap = ph_meld(heap, n1)
    return heap
def ph_delete(heap, node):
    if node is heap:
        child = heap.ph_child
        node.ph_child = None
        return ph_pairing(child)
    parent = node
    while parent.ph_next is not None:
        parent = parent.ph_next
    parent = parent.ph_rightmost_parent
    if node is parent.ph_child and node.ph_child is None:
        parent.ph_child = node.ph_next
        node.ph_next = None
        return heap
    elif node is parent.ph_child:
        child = node.ph_child
        next = node.ph_next
        node.ph_child = None
        node.ph_next = None
        node = ph_pairing(child)
        parent.ph_child = node
    else:
        n = parent.ph_child
        while node is not n.ph_next:
            n = n.ph_next
        child = node.ph_child
        next = node.ph_next
        node.ph_child = None
        node.ph_next = None
        node = ph_pairing(child)
        if node is None:
            node = n
        else:
            n.ph_next = node
    node.ph_next = next
    if next is None:
        node.ph_rightmost_parent = parent
        parent.ph_child_last = node
    return heap
class TaskQueue:
    def __init__(self):
        self.heap = None
    def peek(self):
        return self.heap
    def push(self, v, key=None):
        assert v.ph_child is None
        assert v.ph_next is None
        v.data = None
        v.ph_key = key if key is not None else ticks()
        self.heap = ph_meld(v, self.heap)
    def pop(self):
        v = self.heap
        assert v.ph_next is None
        self.heap = ph_pairing(v.ph_child)
        v.ph_child = None
        return v
    def remove(self, v):
        self.heap = ph_delete(self.heap, v)
class Task:
    def __repr__(self):
        return '<Task>'
    def __init__(self, coro, globals=None):
        self.coro = coro
        self.data = None
        self.state = True
        self.ph_key = 0
        self.ph_child = None
        self.ph_child_last = None
        self.ph_next = None
        self.ph_rightmost_parent = None
    def __iter__(self):
        if not self.state:
            self.state = False
        elif self.state is True:
            self.state = TaskQueue()
        elif type(self.state) is not TaskQueue:
            raise RuntimeError("can't wait")
        return self
    def __next__(self):
        if not self.state:
            raise self.data
        else:
            self.state.push(cur_task)
            cur_task.data = self
    def done(self):
        return not self.state
    def cancel(self):
        if not self.state:
            return False
        if self is cur_task:
            raise RuntimeError("can't cancel self")
        while isinstance(self.data, Task):
            self = self.data
        if hasattr(self.data, "remove"):
            self.data.remove(self)
            _task_queue.push(self)
        elif ticks_diff(self.ph_key, ticks()) > 0:
            _task_queue.remove(self)
            _task_queue.push(self)
        self.data = CancelledError
        return True
class CancelledError(BaseException):
    pass
class TimeoutError(Exception):
    pass
_exc_context = {"message": "Task exception wasn't retrieved", "exception": None, "future": None}
class SingletonGenerator:
    def __init__(self):
        self.state = None
        self.exc = StopIteration()
    def __iter__(self):
        return self
    def __next__(self):
        if self.state is not None:
            _task_queue.push(cur_task, self.state)
            self.state = None
            return None
        else:
            self.exc.__traceback__ = None
            raise self.exc
def sleep_ms(t, sgen=SingletonGenerator()):
    assert sgen.state is None
    sgen.state = ticks_add(ticks(), max(0, t))
    return sgen
def sleep(t):
    return sleep_ms(int(t * 1000))
def _promote_to_task(aw):
    return aw if isinstance(aw, Task) else create_task(aw)
def create_task(coro):
    if not hasattr(coro, "send"):
        raise TypeError("coroutine expected")
    t = Task(coro, globals())
    _task_queue.push(t)
    return t
def run_until_complete(main_task=None):
    global cur_task
    excs_all = (CancelledError, Exception)
    excs_stop = (CancelledError, StopIteration)
    while True:
        dt = 1
        while dt > 0:
            dt = -1
            t = _task_queue.peek()
            if t:
                dt = max(0, ticks_diff(t.ph_key, ticks()))
            else:
                cur_task = None
                if not main_task or not main_task.state:
                    return
                dt = 3
            if dt > 0:
                sleep_(dt)
        t = _task_queue.pop()
        cur_task = t
        try:
            exc = t.data
            if not exc:
                t.coro.send(None)
            else:
                t.data = None
                t.coro.throw(exc)
        except excs_all as er:
            assert t.data is None
            awaited = t is main_task
            if awaited:
                cur_task = None
                if not isinstance(er, StopIteration):
                    t.state = False
                    raise er
                if t.state is None:
                    t.state = False
            if t.state:
                if t.state is True:
                    t.state = False if awaited else None
                elif callable(t.state):
                    t.state(t, er)
                    t.state = False
                    awaited = True
                else:
                    while t.state.peek():
                        _task_queue.push(t.state.pop())
                        awaited = True
                    t.state = False
                if not awaited and not isinstance(er, excs_stop):
                    _task_queue.push(t)
                t.data = er
            elif t.state is None:
                t.data = exc
                _exc_context["exception"] = exc
                _exc_context["future"] = t
                Loop.call_exception_handler(_exc_context)
            if t is main_task:
                return er.value
def run(coro):
    return run_until_complete(create_task(coro))
async def _stopper():
    pass
cur_task = None
_stop_task = None
class Loop:
    _exc_handler = None
    def create_task(coro):
        return create_task(coro)
    def run_forever():
        global _stop_task
        _stop_task = Task(_stopper(), globals())
        run_until_complete(_stop_task)
    def run_until_complete(aw):
        return run_until_complete(_promote_to_task(aw))
    def stop():
        global _stop_task
        if _stop_task is not None:
            _task_queue.push(_stop_task)
            _stop_task = None
    def close():
        pass
    def set_exception_handler(handler):
        Loop._exc_handler = handler
    def get_exception_handler():
        return Loop._exc_handler
    def default_exception_handler(loop, context):
        print(context["message"], file=sys.stderr)
        print("future:", context["future"], "coro=", context["future"].coro, file=sys.stderr)
        sys.print_exception(context["exception"], sys.stderr)
    def call_exception_handler(context):
        (Loop._exc_handler or Loop.default_exception_handler)(Loop, context)
def get_event_loop(runq_len=0, waitq_len=0):
    return Loop
def current_task():
    if cur_task is None:
        raise RuntimeError("no running event loop")
    return cur_task
def new_event_loop():
    global _task_queue
    _task_queue = TaskQueue()
    return Loop
new_event_loop()
class Event:
    def __init__(self):
        self.state = False
        self.waiting = TaskQueue()
    def is_set(self):
        return self.state
    def set(self):
        while self.waiting.peek():
            _task_queue.push(self.waiting.pop())
        self.state = True
    def clear(self):
        self.state = False
    def wait(self):
        if not self.state:
            self.waiting.push(cur_task)
            cur_task.data = self.waiting
            yield
        return True
class ThreadSafeFlag:
    def __init__(self):
        self.state = 0
    def set(self):
        self.state = 1
    def clear(self):
        self.state = 0
    async def wait(self):
        while not self.state:
            await sleep_ms(1)
        self.state = 0
async def _run(waiter, aw):
    try:
        result = await aw
        status = True
    except BaseException as er:
        result = None
        status = er
    if waiter.data is None:
        if waiter.cancel():
            waiter.data = CancelledError(status, result)
async def wait_for(aw, timeout, sleep=sleep):
    aw = _promote_to_task(aw)
    if timeout is None:
        return await aw
    runner_task = create_task(_run(cur_task, aw))
    try:
        await sleep(timeout)
    except CancelledError as er:
        status = er.value
        if status is None:
            runner_task.cancel()
            raise er
        elif status is True:
            return er.args[1]
        else:
            raise status
    runner_task.cancel()
    await runner_task
    raise TimeoutError
def wait_for_ms(aw, timeout):
    return wait_for(aw, timeout, sleep_ms)
class _Remove:
    @staticmethod
    def remove(t):
        pass
def gather(*aws, return_exceptions=False):
    def done(t, er):
        nonlocal state
        if gather_task.data is not _Remove:
            return
        elif not return_exceptions and not isinstance(er, StopIteration):
            state = er
        else:
            state -= 1
            if state:
                return
        _task_queue.push(gather_task)
    ts = [_promote_to_task(aw) for aw in aws]
    state = 0
    for i in range(len(ts)):
        if ts[i].state is True:
            ts[i].state = done
            state += 1
        elif not ts[i].state:
            if not isinstance(ts[i].data, StopIteration):
                if not return_exceptions:
                    state = -len(ts)
        else:
            raise RuntimeError("can't gather")
    gather_task = cur_task
    cancel_all = False
    if state > 0:
        gather_task.data = _Remove
        try:
            yield
        except CancelledError as er:
            cancel_all = True
            state = er
    for i in range(len(ts)):
        if ts[i].state is done:
            ts[i].state = True
            if cancel_all:
                ts[i].cancel()
        elif isinstance(ts[i].data, StopIteration):
            ts[i] = ts[i].data.value
        else:
            if return_exceptions:
                ts[i] = ts[i].data
            elif isinstance(state, int):
                state = ts[i].data
    if state:
        raise state
    return ts
class Lock:
    def __init__(self):
        self.state = 0
        self.waiting = TaskQueue()
    def locked(self):
        return self.state == 1
    def release(self):
        if self.state != 1:
            raise RuntimeError("Lock not acquired")
        if self.waiting.peek():
            self.state = self.waiting.pop()
            _task_queue.push(self.state)
        else:
            self.state = 0
    def acquire(self):
        if self.state != 0:
            self.waiting.push(cur_task)
            cur_task.data = self.waiting
            try:
                yield
            except CancelledError as er:
                if self.state == cur_task:
                    self.state = 1
                    self.release()
                raise er
        self.state = 1
        return True
    async def __aenter__(self):
        return await self.acquire()
    async def __aexit__(self, exc_type, exc, tb):
        return self.release()
`;
