import {
  blob,
  mb,
  role,
  StorageObject,
} from '@microsoft/rayfin-core';

@blob({
  maxSize: mb(25),
  allowedContentTypes: ['image/png', 'image/jpeg'],
})
@role('authenticated', 'read')
@role('authenticated', ['create', 'delete'], {
  policy: (claims, item) => claims.sub.eq(item.owner_id),
})
export class ShoeDesignImage extends StorageObject {}
