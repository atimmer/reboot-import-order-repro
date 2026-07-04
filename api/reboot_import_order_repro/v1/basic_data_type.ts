import { reader, writer } from "@reboot-dev/reboot-api";
import { z } from "zod/v4";

const basicData = z.object({
  title: z.string().meta({ tag: 1 }),
  count: z.number().int().meta({ tag: 2 }),
  active: z.boolean().meta({ tag: 3 }),
  labels: z.array(z.string()).meta({ tag: 4 }),
});

export const BasicDataType = {
  state: {
    current: basicData.optional().meta({ tag: 1 }),
  },
  methods: {
    get: reader({
      request: {},
      response: {
        current: basicData.meta({ tag: 1 }),
      },
    }),
    set: writer({
      request: {
        title: z.string().meta({ tag: 1 }),
        count: z.number().int().meta({ tag: 2 }),
        active: z.boolean().meta({ tag: 3 }),
        labels: z.array(z.string()).meta({ tag: 4 }),
      },
      response: {},
    }),
  },
};

export const api = {
  BasicDataType,
};
