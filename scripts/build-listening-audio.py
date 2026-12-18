"""Render the German listening exam with OpenRouter voices and FFmpeg."""
import argparse
from array import array
from functools import cache
import json
import math
from pathlib import Path
import random
import subprocess
from tempfile import TemporaryDirectory
import wave

RATE = 24_000
ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data' / 'listening'
NARRATOR = 'Amelie'
RESTAURANT = DATA / 'ambience' / 'restaurant.ogg'
RADIO_MUSIC = DATA / 'ambience' / 'radio-music.ogg'
DELIVERY = {
    'opinion': 'natural conversational speech, thoughtful and clear',
    'interview': 'engaged conversation, warm and natural, with subtle emphasis',
    'dialogue': 'friendly everyday conversation, lightly expressive, natural reactions',
    'announcement': 'clear public announcement, measured pace, distinct numbers and times',
    'voicemail': 'friendly phone message, natural pace, clear times and names',
    'radio': 'bright upbeat local radio presenter, smiling warm delivery, clear and lively',
}
SCENE_DELIVERY = {
    'station': 'announcement',
    'loudspeaker': 'announcement',
    'phone': 'voicemail',
    'cafe': 'dialogue',
    'radio': 'radio',
}


def silence(seconds):
    return array('h', [0]) * round(RATE * seconds)


@cache
def speech(voice, text, direction=None):
    spoken = f'[{direction}] {text}' if direction else text
    encoded = subprocess.run(
        ['node', '--env-file-if-exists=.env', 'scripts/listening-speech.mjs'],
        input=json.dumps({'text': spoken, 'voice': voice}).encode(),
        stdout=subprocess.PIPE, cwd=ROOT, check=True,
    ).stdout
    samples = decode_pcm(['-i', 'pipe:0'], encoded)
    if max(map(abs, samples), default=0) < 200:
        raise RuntimeError(f'No speech generated for voice {voice}')
    return normalize_peak(samples, 19_000)


def decode_pcm(input_args, encoded=None, audio_filter=None):
    filters = ['-af', audio_filter] if audio_filter else []
    decoded = subprocess.run([
        'ffmpeg', '-v', 'error', *input_args, *filters, '-f', 's16le',
        '-ar', str(RATE), '-ac', '1', 'pipe:1',
    ], input=encoded, stdout=subprocess.PIPE, check=True).stdout
    return array('h', decoded)


def normalize_peak(samples, target):
    peak = max(map(abs, samples), default=0)
    if not peak:
        return samples
    return array('h', (round(sample * target / peak) for sample in samples))


def phone_audio(samples):
    # Narrowband handset EQ and an 8 kHz G.711 A-law round trip.
    handset = ('highpass=f=380,highpass=f=380,lowpass=f=2700,lowpass=f=2700,'
               'equalizer=f=1200:t=q:w=1:g=5,volume=2,asoftclip')
    encoded = subprocess.run([
        'ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(RATE), '-ac', '1',
        '-i', 'pipe:0', '-af', handset, '-c:a', 'pcm_alaw', '-ar', '8000', '-f', 'alaw', 'pipe:1',
    ], input=samples.tobytes(), stdout=subprocess.PIPE, check=True).stdout
    telephone = decode_pcm(['-f', 'alaw', '-ar', '8000', '-ac', '1', '-i', 'pipe:0'],
                           encoded, 'highpass=f=300,lowpass=f=3200')
    padding = max(0, len(samples) - len(telephone))
    telephone.extend(array('h', [0]) * padding)
    telephone = telephone[:len(samples)]
    return normalize_peak(telephone, 16_000)


@cache
def restaurant_background():
    return decode_pcm(['-i', str(RESTAURANT)], audio_filter='highpass=f=100,lowpass=f=6500')


def restaurant_audio(samples):
    foreground = silence(.75) + samples + silence(.6)
    room = restaurant_background()
    start = RATE * 9
    bed = [room[(start + index) % len(room)] for index in range(len(foreground))]
    rms = math.sqrt(sum(sample * sample for sample in bed) / len(bed))
    gain = 730 / rms
    return array('h', (
        round(max(-32_767, min(32_767, voice + noise * gain * min(
            1, index / (RATE * .35), (len(bed) - 1 - index) / (RATE * .5),
        ))))
        for index, (voice, noise) in enumerate(zip(foreground, bed))
    ))


def station_audio(samples):
    output = silence(.55) + samples + silence(.6)
    rng = random.Random(58)
    low = muffled = rumble = 0.0
    echo = silence(.095)
    for i, sample in enumerate(output):
        t = i / RATE
        noise = rng.uniform(-1, 1)
        low += .027 * (sample - low)
        rumble += .009 * (noise - rumble)
        delayed = echo[i % len(echo)]
        echo[i % len(echo)] = sample
        muffled += .24 * ((sample - .78 * low) - muffled)
        chime = 0
        for offset, pitch in ((.09, 660), (.27, 830)):
            age = t - offset
            if 0 <= age < .24:
                chime += 1800 * math.sin(2 * math.pi * pitch * age) * math.sin(math.pi * age / .24) ** 2
        value = 1.08 * muffled + .24 * delayed + 2500 * rumble + 240 * math.sin(2 * math.pi * 93 * t) + chime
        fade = min(1, i / (RATE * .045), (len(output) - 1 - i) / (RATE * .045))
        output[i] = round(max(-32_767, min(32_767, value * fade)))
    return output


def loudspeaker_audio(samples):
    source = silence(.2) + samples + silence(.38)
    speaker = decode_pcm(
        ['-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', 'pipe:0'],
        source.tobytes(),
        'highpass=f=250,lowpass=f=4700,equalizer=f=1450:t=q:w=1:g=4,'
        'aecho=0.85:0.80:67|121|213|335:0.29|0.19|0.12|0.07',
    )
    return normalize_peak(speaker, 17_000)


@cache
def radio_music():
    return normalize_peak(decode_pcm(
        ['-i', str(RADIO_MUSIC)], audio_filter='highpass=f=75,lowpass=f=7000',
    ), 13_500)


def radio_audio(samples, music_start=0):
    voice = decode_pcm(
        ['-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', 'pipe:0'],
        samples.tobytes(),
        'highpass=f=105,lowpass=f=7300,equalizer=f=2700:t=q:w=1:g=2,'
        'acompressor=threshold=0.1:ratio=2:attack=10:release=100',
    )
    before, after = 1.15, .95
    foreground = silence(before) + normalize_peak(voice, 18_000) + silence(after)
    music = radio_music()
    start = round(music_start * RATE)
    output = array('h')
    for index, sample in enumerate(foreground):
        time = index / RATE
        remaining = (len(foreground) - 1 - index) / RATE
        attack = (time - (before - .40)) / .36
        release = (remaining - (after - .56)) / .50
        under_speech = min(1, max(0, min(attack, release)))
        gain = .78 - .63 * under_speech
        fade = min(1, time / .09, remaining / .42)
        bed = music[(start + index) % len(music)]
        output.append(round(max(-32_767, min(32_767, sample + bed * gain * fade))))
    return output


def render_scene(clip, part_number):
    effect = clip.get('effect')
    style = clip.get('delivery', SCENE_DELIVERY.get(
        effect, {1: 'opinion', 2: 'interview', 3: 'dialogue'}[part_number],
    ))
    scene = array('h')
    for voice, line, *overrides in clip['lines']:
        direction = overrides[0] if overrides else DELIVERY[style]
        scene += speech(voice, line, direction) + silence(.25)
    if effect == 'radio':
        return radio_audio(scene, clip.get('musicStart', 0))
    return SCENE_EFFECTS[effect](scene) if effect else scene


SCENE_EFFECTS = {
    'phone': phone_audio,
    'station': station_audio,
    'cafe': restaurant_audio,
    'loudspeaker': loudspeaker_audio,
}


def render_part(part, number):
    take = silence(.2)
    if number == 1:
        take += speech(NARRATOR, 'Teil eins. Sie hören fünf Aussagen. Lesen Sie jetzt die Aufgaben einundvierzig bis fünfundvierzig.')
        take += silence(30)
    elif number == 2:
        take += speech(NARRATOR, 'Teil zwei. Sie hören ein Gespräch. Lesen Sie jetzt die Aufgaben sechsundvierzig bis fünfundfünfzig.')
        take += silence(60)
    else:
        take += speech(NARRATOR, 'Teil drei. Sie hören fünf kurze Texte.')
        take += silence(1)
    if 'intro' in part:
        take += speech(NARRATOR, part['intro']) + silence(1)
    for clip in part['clips']:
        if 'number' in clip:
            take += speech(NARRATOR, f"Nummer {clip['number']}.")
            take += silence(.6)
        if 'context' in clip:
            take += speech(NARRATOR, clip['context']) + silence(8)
        scene = render_scene(clip, number)
        take += scene
        if number in (2, 3):
            take += silence(8)
            take += speech(NARRATOR, 'Sie hören den Text noch einmal.')
            take += silence(.8) + scene
        take += silence(10 if number != 2 else 20)
    return take


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('exam', nargs='?', default='exam-1', help='Exam JSON filename without extension')
    parser.add_argument('--part', type=int, help='Render only the specified numbered part')
    args = parser.parse_args()
    exam = json.loads((DATA / f'{args.exam}.json').read_text())
    if args.part is not None and not 1 <= args.part <= len(exam['parts']):
        parser.error(f"--part must be between 1 and {len(exam['parts'])}")
    with TemporaryDirectory(dir=DATA) as tmp:
        directory = Path(tmp)
        tracks = []
        for number, part in enumerate(exam['parts'], 1):
            if args.part is not None and number != args.part:
                continue
            audio = render_part(part, number)
            wav = directory / 'part.wav'
            with wave.open(str(wav), 'wb') as out:
                out.setparams((1, 2, RATE, 0, 'NONE', 'not compressed'))
                out.writeframes(audio.tobytes())
            target = DATA / f'{exam["id"]}-part-{number}.webm'
            encoded = directory / target.name
            encoded.unlink(missing_ok=True)
            subprocess.run([
                'ffmpeg', '-v', 'error', '-i', str(wav), '-c:a', 'libopus',
                '-application', 'voip', '-b:a', '13k', '-frame_duration', '60', str(encoded),
            ], check=True)
            tracks.append((encoded, target))
            print(f'{target.name}: {len(audio) / RATE:.1f} s', flush=True)
        for encoded, target in tracks:
            encoded.replace(target)


if __name__ == '__main__':
    main()
