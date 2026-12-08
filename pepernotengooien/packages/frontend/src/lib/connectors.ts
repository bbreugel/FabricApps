// #region rayfin:app-owned — copied verbatim by the Rayfin CLI; edit freely.
//-----------------------------------------------------------------------
// <copyright company="Microsoft Corporation">
//        Copyright (c) Microsoft Corporation.  All rights reserved.
//        Licensed under the MIT license. See LICENSE file in the project root for full license information.
// </copyright>
//-----------------------------------------------------------------------

import type {
  ConnectorConfigs,
  ConnectorsRuntime,
} from '@microsoft/rayfin-connectors';
import { connectorConfig as gameDbConfig } from '../../../../rayfin/connectors/gamedb/schema';
import type { GameDbSchema } from '../../../../rayfin/connectors/gamedb/schema';
// #endregion rayfin:app-owned

export type AppConnectorsSchema = { gamedb: GameDbSchema };

export const connectorConfigs = {
  gamedb: gameDbConfig,
} satisfies ConnectorConfigs<AppConnectorsSchema>;

export const connectorRuntimes: ConnectorsRuntime = {};
