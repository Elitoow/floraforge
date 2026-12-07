export function createLodSelector({ thresholdsMeters = [18, 48], hysteresisMeters = 2 } = {}) {
  if (!Array.isArray(thresholdsMeters) || thresholdsMeters.length !== 2 || thresholdsMeters.some(value => !Number.isFinite(value) || value <= 0) || thresholdsMeters[0] >= thresholdsMeters[1]) {
    throw new RangeError('two increasing positive LOD distance thresholds are required');
  }
  if (!Number.isFinite(hysteresisMeters) || hysteresisMeters < 0 || hysteresisMeters >= (thresholdsMeters[1] - thresholdsMeters[0]) / 2) {
    throw new RangeError('hysteresis must be finite, non-negative, and less than half the threshold gap');
  }
  let selected = 0;
  return {
    update(distanceMeters) {
      if (!Number.isFinite(distanceMeters) || distanceMeters < 0) throw new RangeError('distance must be finite and non-negative');
      while (selected < 2 && distanceMeters >= thresholdsMeters[selected] + hysteresisMeters) selected += 1;
      while (selected > 0 && distanceMeters <= thresholdsMeters[selected - 1] - hysteresisMeters) selected -= 1;
      return selected;
    },
    current() { return selected; },
    reset(level = 0) {
      if (!Number.isInteger(level) || level < 0 || level > 2) throw new RangeError('LOD level must be 0, 1, or 2');
      selected = level;
      return selected;
    }
  };
}
