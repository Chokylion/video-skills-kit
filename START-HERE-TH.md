# เริ่มตรงนี้ (ภาษาไทย)

ชุดนี้คือของทั้งหมดที่ใช้ทำคลิป **One Day of MH in Wafer Sort** (วิดีโอ Senior Project 5 นาที) จัดไว้ให้คนอื่นทำต่อได้ โดยใช้ AI agent (Claude Code หรือ GitHub Copilot) เป็นคนลงมือ

ดูคลิป: https://chokylion.github.io/mh-wafersort-video/

## ต้องมีอะไรในเครื่อง
- Git, Node 20 ขึ้นไป, ffmpeg, uv (Windows ใช้ Git Bash)
  `winget install Git.Git OpenJS.NodeJS.LTS Gyan.FFmpeg astral-sh.uv`
- ฟอนต์ Barlow (Regular, Medium, SemiBold, Bold) จาก https://fonts.google.com/specimen/Barlow
- ที่ว่างประมาณ 4 GB และ RAM 16 GB

## ติดตั้ง (ครั้งเดียว)
เปิด Git Bash แล้วพิมพ์

```sh
git clone https://github.com/Chokylion/video-skills-kit.git
cd video-skills-kit
sh setup.sh --check                    # ดูว่าขาดอะไร
sh setup.sh --film --skills claude     # โหลดประมาณ 2 GB ใช้ 10-20 นาที (ถ้าใช้ Copilot เปลี่ยนเป็น --skills copilot)
```

เสร็จแล้วจะได้
- `~/lemo-opuscar` เครื่องมือทำหนัง (เรนเดอร์ เสียงพากย์ ตรวจเวลาอ่าน)
- `~/OpenMontage` คู่มือกำกับเสียงและรีวิว
- `~/diorama` คู่มือทำฉาก 3D แบบ pixel diorama
- `~/lemo-opuscar/films/mh-wafersort` ไฟล์ต้นฉบับของหนัง (cut 6)
- skill ทั้งหมดใน `~/.claude/skills` (หรือ `~/.copilot/skills`)

## เริ่มทำงาน
เปิด agent ในโฟลเดอร์ `~/lemo-opuscar` แล้วสั่งประมาณนี้

> ใช้ skill deck-film อ่านไฟล์ handover ของหนัง MH ก่อน แล้ว build หนังหนึ่งรอบเพื่อเช็กว่าเครื่องพร้อม

build เต็มหนึ่งรอบ (`sh films/mh-wafersort/build.sh`) ใช้ประมาณ 20 นาที จบแล้วเปิด `films/mh-wafersort/out/report.html` ดูผล

## อยากแก้หนัง ทำแบบนี้
1. บอก agent ว่าจะแก้ตรงไหน (นาทีที่เท่าไร เปลี่ยนเป็นอะไร)
2. ให้ agent สรุปรายการที่จะแก้ก่อน แล้วค่อยสั่งให้ทำ
3. ตัวเลขใหม่ทุกตัวต้องมีที่มา และต้องเพิ่มใน `FACTS.md`
4. หนังต้องยาวไม่เกิน 5 นาที ตอนนี้เหลือ 1.6 วินาที ถ้าเพิ่มคำพูดต้องตัดที่อื่นออก
5. ห้ามมีชื่อ tester ลอต สินค้า หรือชื่อคนจริงในภาพ

## ไฟล์ที่ควรอ่าน
| ไฟล์ | เรื่อง |
|---|---|
| `skills/deck-film/references/mh-film-handover.md` | สถานะหนัง กฎของงาน งานที่ค้าง และคลิปถัดไปที่เสนอไว้ |
| `skills/deck-film/SKILL.md` | ขั้นตอนทำและแก้หนังทั้งหมด |
| `HOW-THE-MH-FILM-WAS-MADE.md` | ขั้นไหนใช้ skill หรือเครื่องมืออะไร |
| `THIRD-PARTY.md` | เครื่องมือของคนอื่น license และเวอร์ชันที่ใช้ |

## ของที่ไม่ได้ใส่มา
สไลด์ deck รูปหน้าจอดิบ ผังโรงงาน และไฟล์ข้อมูล เป็นข้อมูลภายในบริษัท ถ้าต้องใช้ให้ขอจากเจ้าของงานโดยตรง
