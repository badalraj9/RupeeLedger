function compareKeys(left: string, right: string) {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function encode(value: unknown, ancestors: WeakSet<object>): string {
  if (value === null) return 'null';

  switch (typeof value) {
    case 'bigint':
      return JSON.stringify(value.toString());
    case 'boolean':
      return value ? 'true' : 'false';
    case 'string':
      return JSON.stringify(value);
    case 'object': {
      if (ancestors.has(value)) {
        throw new TypeError('Cannot serialize a circular value');
      }

      ancestors.add(value);
      try {
        if (Array.isArray(value)) {
          return `[${value.map((item) => encode(item, ancestors)).join(',')}]`;
        }

        const prototype = Object.getPrototypeOf(value);
        if (prototype !== Object.prototype && prototype !== null) {
          throw new TypeError('Cannot serialize a non-plain object');
        }

        const record = value as Record<string, unknown>;
        const entries = Object.keys(record)
          .sort(compareKeys)
          .map((key) => `${JSON.stringify(key)}:${encode(record[key], ancestors)}`);
        return `{${entries.join(',')}}`;
      } finally {
        ancestors.delete(value);
      }
    }
    default:
      throw new TypeError('Cannot serialize this value');
  }
}

export function serialize(value: unknown): string {
  return encode(value, new WeakSet<object>());
}
