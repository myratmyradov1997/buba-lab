// Драйвер экрана для настоящей платы: файл ssd1306.py. Проверяется на прошивке MicroPython в tests/chip.
export const SSD1306_PY = `# Экран SSD1306 на шине I2C, 128x32 или 128x64.
# Сохрани этот файл на плату под именем ssd1306.py рядом с main.py.
from framebuf import FrameBuffer, MONO_VLSB


class SSD1306_I2C(FrameBuffer):
    def __init__(self, width, height, i2c, addr=0x3C):
        self.width = width
        self.height = height
        self.i2c = i2c
        self.addr = addr
        self.buffer = bytearray(width * height // 8)
        super().__init__(self.buffer, width, height, MONO_VLSB)
        self._command(0xAE)                        # выключить на время настройки
        self._command(0x20, 0x00)                  # запись слева направо, потом вниз
        self._command(0x40, 0xA1, 0xC8)            # начало кадра и ориентация
        self._command(0xA8, height - 1, 0xD3, 0)   # высота и сдвиг
        self._command(0xDA, 0x02 if width > 2 * height else 0x12)
        self._command(0xD5, 0x80, 0xD9, 0xF1, 0xDB, 0x30)
        self._command(0x81, 0xFF, 0xA4, 0xA6)      # яркость, обычный режим
        self._command(0x8D, 0x14)                  # питание пикселей
        self.fill(0)
        self.show()
        self._command(0xAF)                        # включить

    def _command(self, *values):
        for value in values:
            self.i2c.writeto(self.addr, bytes((0x80, value)))

    def show(self):
        self._command(0x21, 0, self.width - 1, 0x22, 0, self.height // 8 - 1)
        self.i2c.writevto(self.addr, (b'\\x40', self.buffer))

    def contrast(self, value):
        self._command(0x81, value)

    def invert(self, on):
        self._command(0xA7 if on else 0xA6)

    def poweroff(self):
        self._command(0xAE)

    def poweron(self):
        self._command(0xAF)
`;
