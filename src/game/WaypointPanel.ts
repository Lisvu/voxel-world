import { destinations, guidance, limit, mark, readJournal, type Position } from './waypoints';
import './waypoints.css';

export function createWaypoints(scope: string, position: () => Position, signal: AbortSignal) {
  const key = 'voxel-waypoints-v1:' + scope;
  const get = (id: string) => document.getElementById(id)!;
  const input = get('pin-name') as HTMLInputElement;
  const status = get('pin-status');
  const hud = get('pin-guide'), arrow = get('pin-arrow');
  const list = get('pin-list');
  let raw = null;
  try { raw = localStorage.getItem(key); } catch { /* Session only */ }
  const book = readJournal(raw);
  let target = destinations(book).find(p => p.name === book.target);
  let temporary = false;

  function save(message: string) {
    target = destinations(book).find(p => p.name === book.target);
    try {
      localStorage.setItem(key, JSON.stringify(book));
      temporary = false;
    } catch { temporary = true; }
    render(message);
  }

  function action(label: string, run: () => void) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.onclick = run;
    return button;
  }

  function render(message = '') {
    const here = position();
    get('pin-here').textContent = '当前位置  ' + coordinates(here);
    get('pin-count').textContent = book.pins.length + ' / ' + limit;
    status.textContent = message + (temporary ? ' 浏览器无法保存，改动仅本次有效。' : '');
    list.replaceChildren();
    for (const pin of destinations(book)) {
      const row = document.createElement('li');
      const details = document.createElement('div');
      const name = document.createElement('strong');
      const location = document.createElement('small');
      name.textContent = pin.name;
      location.textContent = coordinates(pin) + ' · ' + guidance(here, pin, 0).distance + ' 格';
      details.append(name, location);
      const tracked = pin.name === book.target;
      row.classList.toggle('tracked', tracked);
      const track = action(tracked ? '停止' : '追踪', () => {
        book.target = tracked ? null : pin.name;
        save(tracked ? '已停止追踪' : '正在追踪 ' + pin.name);
      });
      track.setAttribute('aria-label', track.textContent + ' ' + pin.name);
      row.append(details, track);
      if (book.pins.some(p => p === pin)) {
        let confirming = false;
        const remove = action('删除', () => {
          if (!confirming) {
            confirming = true;
            remove.textContent = '确认删除';
            remove.focus();
            return;
          }
          book.pins = book.pins.filter(p => p !== pin);
          if (tracked) book.target = null;
          save('已删除 ' + pin.name);
        });
        remove.onblur = () => { confirming = false; remove.textContent = '删除'; };
        row.append(remove);
      }
      list.append(row);
    }
  }

  get('pin-form').addEventListener('submit', event => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) return render('请输入路标名称');
    if (book.pins.length >= limit) return render('已达上限，请先删除闲置路标');
    if (name === '最近阵亡' || destinations(book).some(p => p.name === name)) return render('名称已使用，请换一个');
    book.pins.unshift(mark(name, position()));
    book.target = name;
    input.value = '';
    save('已标记并追踪 ' + name);
  }, { signal });

  return {
    render,
    recordDeath() {
      book.death = mark('最近阵亡', position());
      book.target = book.death.name;
      save('已记录阵亡地点');
    },
    update(p: Position, yaw: number) {
      hud.hidden = !target;
      if (!target) return;
      const { rotation, near, label } = guidance(p, target, yaw);
      arrow.style.transform = 'rotate(' + rotation + 'rad)';
      arrow.hidden = near;
      const text = target.name + ' · ' + label;
      if (get('pin-label').textContent !== text) get('pin-label').textContent = text;
    },
    draw(ctx: CanvasRenderingContext2D, cx: number, cz: number, scale: number) {
      ctx.save();
      const pins = destinations(book).slice(1).filter(p => p !== target);
      if (target) pins.push(target);
      for (const pin of pins) {
        const x = (56 + pin.x - cx) * scale, y = (56 + pin.z - cz) * scale;
        const active = pin === target;
        ctx.beginPath();
        ctx.arc(x, y, active ? 8 : 4, 0, 2 * Math.PI);
        ctx.strokeStyle = '#172e26';
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.strokeStyle = active ? '#ffcf52' : '#82ffda';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      ctx.restore();
    },
  };
}

function coordinates(p: { x: number; y?: number; z: number }) {
  return 'X ' + Math.round(p.x) + (p.y === undefined ? '' : '  Y ' + Math.round(p.y)) + '  Z ' + Math.round(p.z);
}
