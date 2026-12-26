# DE25-Nano Guide

Setup files and lab instructions for the **Terasic DE25-Nano** FPGA board with
**Quartus Prime Pro 25.1.1** on Windows.

By **Elias Antoun** &mdash; Notre Dame University &ndash; Louaize.

### 👉 Students: use the guide

**<https://elias-antoun.github.io/de25-nano-setup/>**

The page fills every path in for your own Quartus installation, project folder
and project name, gives you a copy button on each one, and remembers which
steps you have finished. The text below is the same material, for reference.

---

## Setup — once per PC

1. Install **Quartus Prime Pro 25.1.1** for Windows with the Quartus Prime Installer.
   It has to be Pro: the DE25-Nano's chip is an Agilex 5 (`A5EB013BB23BE4SR1`),
   which the Lite edition does not support. Tick **Quartus Prime Pro Edition Software**,
   **Agilex 5 device support** and, under *After-install actions*, **Install UART FTDI
   driver** and **Install USB Blaster III driver**.

   **Without Agilex 5 device support Quartus installs fine and cannot compile for the
   board.** Expect about 16 GB to download, and keep about 50 GB free: the downloads stay
   beside the install unless *Delete downloaded files after install* is ticked. Ashling RiscFree is
   only for the Nios V demos and is not needed. Default folder: `C:\altera_pro\25.1.1`.

   Quartus Prime Pro needs a licence. For the DE25-Nano it is the free Agilex 5 E-Series
   licence, **SW-AGILEX-5E**.
2. Download the setup zip from [Releases](../../releases/latest) and copy its `Tools` folder to `C:\DE25_Nano\Tools`.
   System Builder has no installer. There is no `bin32` and no Control Panel this time.
3. Plug the 5 V adapter into the DC jack `J11` — USB does not power the board — then the
   Type-C cable into the **lower** Type-C socket on the right edge, **USB-Blaster III**
   (`J2`). Leave the DIP switch `SW5` at its factory setting (`MSEL = 001`).
   LED `LED11` (3.3 V) lights.
4. The factory demo loads from flash: `LED10` (CONF_DONE) lights and LEDs blink.
   Device Manager shows **JTAG cables ▸ USB Blaster III**.

## Lab workflow — once per project

### 1. Create the project in System Builder

Run `C:\DE25_Nano\Tools\SystemBuilder\DE25_Nano_SystemBuilder.exe`. It generates a
Quartus project with every DE25-Nano pin and I/O voltage assigned.

- **Project Name:** `led_counter` — this becomes the top-level entity name.
- **System Configuration:** it opens with eight peripherals ticked. Keep **CLOCK**,
  **Button x 2** and **LED x 8**; untick SDRAM, ADC 2x5 Header, HDMI TX, UART and
  Switch x 4.
- **GPIO-0 / GPIO-1 Header:** None. **Prefix Name:** blank.
- Click **Generate** and save to a folder **with no spaces in its path**,
  e.g. `C:\fpga\led_counter`.

You get `led_counter.qpf`, `.qsf` (pins and I/O voltages), `.sdc`, `.htm` (pin table)
and `led_counter.v`, an empty wrapper with the ports declared.

### 2. Add the design

Open `led_counter.v` and paste this just above `endmodule`, keeping the `module` line
System Builder wrote:

```verilog
// 32-bit counter on the 50 MHz clock. Hold KEY1 to clear it.
reg [31:0] count = 32'd0;

always @(posedge CLOCK0_50)
    if (!KEY[1]) count <= 32'd0;  // the buttons are active low
    else         count <= count + 32'd1;

// Hold KEY0 to show faster bits. The LEDs are active low, so invert.
assign LED = KEY[0] ? ~count[29:22] : ~count[27:20];
```

### 3. Compile

Open `led_counter.qpf` in Quartus Prime Pro, then **Processing ▸ Start Compilation**.
Wait for *Quartus Prime Full Compilation was successful* — a few minutes, even for this.
Warnings are normal; look for errors and critical warnings. Output lands at
`output_files\led_counter.sof`.

### 4. Program the board

**Tools ▸ Programmer**, then:

1. **Hardware Setup…** → `DE25-Nano [USB-1]` → **Close**. Mode: `JTAG`.
2. **Auto Detect**: the FPGA and the `QSPI128Mb` flash appear (the flash because `SW5`
   is in flash mode).
3. Select the FPGA → **Change File…** → your `.sof`.
4. Tick **Program/Configure** on the FPGA row only → **Start** → *100% (Successful)*.

`LED10` lights and the LEDs count in binary. Hold `KEY0` for four times the speed; hold
`KEY1` to clear the count. A `.sof` is **volatile**: after a power cycle the factory demo
loads from flash again.

## Linux on the Arm cores — once per board

Beside the FPGA the chip has four Arm cores, and the microSD card in the box runs
**Ubuntu 22.04** (`aarch64`) on them.

1. Unplug the adapter, slide the card into socket `J8` (*HPS MICRO SDCARD*) on the
   **underside** of the board, and plug the adapter back in. The factory design in
   flash starts the Arm cores, which boot from the card.
2. Keep the Type-C cable in `J2`; it also carries the serial console. In Device Manager
   ▸ **Ports (COM & LPT)** there are two **USB Serial Port** entries: the **upper** one
   is Linux.
3. In [PuTTY](https://www.chiark.greenend.org.uk/~sgtatham/putty/latest.html): Connection
   type **Serial**, Serial line = that COM port, Speed **115200** → **Open**.
4. Press Enter if the window is empty, then log in as `terasic`, password `123`.
   Run `sudo poweroff` before pulling the power.

**Terminal stays blank?** Press Enter; check it is the upper COM port at 115200; check
the card and `SW5` (`001`). If someone flashed their own `.jic`, copy
`Demonstration\SoC_FPGA\GHRD\output_files` from Terasic's System CD and run
`program_qspi_flash\flash_program.bat` to restore the factory design.
**Re-writing the card:** download *Linux BSP: MicroSD Card Image* from
<http://de25-nano.terasic.com/cd/> (card ≥ 8 GB) and write it with [Rufus](https://rufus.ie/).

## Signals

Taken from the *DE25-Nano User Manual* (Terasic, 3 November 2025).

| Peripheral | Polarity |
| --- | --- |
| LEDs (`LED`) | **Active LOW** — `0` lights an LED (opposite to the DE10-Lite) |
| Push-buttons (`KEY`) | **Active LOW** — `0` while held; debounced in hardware |
| Slide switches (`SW`) | Up = `1`, down (toward the board edge) = `0`; not debounced |

*My First FPGA* calls the LEDs active high, but its own code inverts them; the user
manual is right. Never hand-edit I/O standards: Terasic warns that a wrong bank voltage
can damage the board.

| Signal | Pin | I/O standard |
| --- | --- | --- |
| `LED[0]`…`LED[7]` | `PIN_DF35`, `PIN_DJ32`, `PIN_DN22`, `PIN_DP23`, `PIN_DN25`, `PIN_DP25`, `PIN_DJ27`, `PIN_DP30` | 1.1-V |
| `KEY[0]`, `KEY[1]` | `PIN_C8`, `PIN_C11` | 3.3-V LVCMOS |
| `SW[0]`…`SW[3]` | `PIN_DK24`, `PIN_DD24`, `PIN_DD27`, `PIN_DF27` | 1.1-V |

| Clock | Pin | |
| --- | --- | --- |
| `CLOCK0_50` | `PIN_DJ35` | 50 MHz, 1.1-V |
| `CLOCK1_50` | `PIN_V16` | 50 MHz, 3.3-V LVCMOS |
| `CLOCK2_50` | `PIN_BF23` | 50 MHz, 3.3-V LVCMOS |

## Troubleshooting

**Windows does not recognise the board.** Device Manager → right-click the device →
**Update driver** → **Browse my computer** → `C:\altera_pro\25.1.1\quartus\drivers`
with *Include subfolders* ticked. The USB-Blaster III driver needs the UART FTDI driver,
and both live there.

**Programmer cannot see the board.** Adapter plugged in? Cable in the lower Type-C
socket (`J2`)? Close any other program using the USB-Blaster III. Try another cable;
charge-only cables have no data wires.

**Compilation fails.** No Agilex 5 device listed → re-run the installer with Agilex 5
device support. `CLOCK0_50`/`KEY`/`LED` undeclared → wrong System Builder ticks. Code
must sit above `endmodule`. No spaces in the path.

**My design disappears when I unplug the board.** Normal — see Lab step 4. To keep a
design across power cycles, convert the `.sof` to a `.jic` and program the QSPI flash
(Chapter 4 of the *DE25-Nano Demonstration Manual*); that replaces the factory design,
including the part that starts Linux — see the Linux section for how to restore it.

## Credits

Written and maintained by **Elias Antoun**, Notre Dame University &ndash; Louaize.

Pin assignments, signal polarity, board photos and dialog screenshots are taken from
Terasic's *DE25-Nano User Manual* (3 November 2025) and *DE25-Nano Getting Started
Guide* (11 September 2025). The DE25-Nano board and the System Builder are made by
[Terasic](https://www.terasic.com.tw/); Quartus Prime and Agilex 5 are Altera products.
Redistributed here for coursework only; all rights remain with their owners.

© 2026 Elias Antoun.

---

<details>
<summary>Maintainer notes</summary>

**Running it locally.** `npm run serve`, then open <http://localhost:8000/> in a
browser on the same machine (from Windows too, through WSL's localhost forwarding).
The guide itself is all in `index.html`: no build step, no runtime dependencies.

**Interactions.** `ui.js` and `ui.css` add the theme toggle, search (Ctrl+K), board
hotspots, simulated counter, undo and so on, on top of a page that works without them:
delete their two tags from `index.html` and the guide is plain again. They are ported to
plain JS from [ui lab](https://github.com/xevrion/ui-lab) by Yash Bavadiya (MIT, see
`LICENSES/ui-lab-MIT.txt`). Press `?` on the page for the keyboard shortcuts.

**Updating the download.** The page's button points at
`releases/latest/download/DE25_Nano_Setup.zip`, which always resolves to the newest
release. `scripts/build-zip.sh [path to Terasic's "DE25 Nano" folder]` builds
`downloads/DE25_Nano_Setup.zip` (git-ignored); attach it to a new release under that
exact name and the link never changes.

**Tests.** `npm install`, `npx playwright install chromium`, `scripts/build-zip.sh`,
then `npm test`. The tests serve the folder on `127.0.0.1:4173` themselves.

**Figures.** `uv run --with pymupdf --with pillow python scripts/figures.py "<DE25 Nano
folder>"` re-extracts every screenshot from the Terasic PDFs and redraws the System
Builder outlines. It stops if a figure's size changed in a re-issued manual.

**Hosting.** GitHub Pages serves the root of `main`; push and it redeploys within a
minute. `.nojekyll` tells Pages to serve files as-is.

**Analytics.** Cloudflare Web Analytics, with the same site token as the DE10-Lite guide;
filter the dashboard by the path `/de25-nano-setup/` to separate the two. It is
cookieless. Neither it nor the visit log below runs on `localhost`, so previews and test
runs are not counted.

**Private visit logs.** `visit-log.js` sends each page load to a Cloudflare Worker
(`de25-nano-visits`) that stores it in a D1 database for 30 days: IP, network provider,
country, browser and device, an anonymous ID kept in the browser, how many guide steps
that browser has ticked, the link it came from (`?src=…`) and load time. `?notrack` turns
logging off for a browser (`?track` turns it back on). The Worker's source is kept
outside this repository.

**Reusing the page for another lab.** A student changes *Project name* at the top and
every path updates. The counter-specific parts are Lab step 1's ticks and screenshot,
the code in Lab step 2 and the port block in Signals.

</details>
