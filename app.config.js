module.exports = ({ config }) => {
  const isProduction = process.env.EAS_BUILD_PROFILE === 'production';

  const plugins = (config.plugins || []).map((plugin) => {
    const pluginName = Array.isArray(plugin) ? plugin[0] : plugin;
    if (pluginName !== 'expo-build-properties' || isProduction) {
      return plugin;
    }

    const pluginOpts = Array.isArray(plugin) && plugin[1] ? plugin[1] : {};
    return [
      'expo-build-properties',
      {
        ...pluginOpts,
        android: {
          ...(pluginOpts.android || {}),
          buildArchs: ['arm64-v8a'],
        },
      },
    ];
  });

  return {
    ...config,
    plugins,
  };
};
