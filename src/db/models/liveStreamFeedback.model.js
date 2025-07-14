export default (sequelize, DataTypes) => {
  const LiveStreamFeedback = sequelize.define('LiveStreamFeedback', {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true
    },
    userId: {
      type: DataTypes.BIGINT,
      allowNull: false,
      field: 'user_id'
    },
    liveStreamId: {
      type: DataTypes.BIGINT,
      allowNull: false,
      field: 'live_stream_id'
    },
    isLike: {
      type: DataTypes.BOOLEAN,
      field: 'is_like',
      allowNull: true // true=like, false=dislike, null=none
    },
    report: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false
    },
    createdAt: {
      type: DataTypes.DATE,
      field: 'created_at'
    },
    updatedAt: {
      type: DataTypes.DATE,
      field: 'updated_at'
    }
  }, {
    tableName: 'live_stream_feedbacks',
    schema: 'public',
    underscored: true
  })

  LiveStreamFeedback.associate = models => {
    LiveStreamFeedback.belongsTo(models.User, { foreignKey: 'userId', as: 'user' })
    LiveStreamFeedback.belongsTo(models.LiveStreamMetadata, { foreignKey: 'liveStreamId', as: 'liveStream' })
  }

  return LiveStreamFeedback
}
