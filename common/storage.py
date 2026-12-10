from whitenoise.storage import CompressedManifestStaticFilesStorage


class JoybandStaticStorage(CompressedManifestStaticFilesStorage):
    manifest_strict = False
