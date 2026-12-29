package cn.liutalk.thai;

import android.app.*;
import android.content.*;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.service.quicksettings.*;

public final class ScreenTile extends TileService {
    static void add(MainActivity activity){
        String manual="下拉两次打开快捷设置，点编辑，把「泰听扫屏」拖进常用区。";
        if(Build.VERSION.SDK_INT>=33){
            try{
                activity.getSystemService(StatusBarManager.class).requestAddTileService(
                    new ComponentName(activity,ScreenTile.class),"泰听扫屏",Icon.createWithResource(activity,R.drawable.scan),
                    activity.getMainExecutor(),result->{
                        boolean added=result==StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ADDED||
                                result==StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED;
                        activity.event("notice",0,added?"已添加，下拉快捷设置就能扫屏":manual);
                    });
                return;
            }catch(RuntimeException ignored){}
        }
        activity.event("notice",0,manual);
    }
    @Override public void onStartListening(){
        Tile tile=getQsTile();
        if(tile!=null){tile.setState(Tile.STATE_INACTIVE);tile.updateTile();}
    }
    @Override public void onClick(){
        if(isLocked())unlockAndRun(this::launch);
        else launch();
    }
    private void launch(){
        Intent i=ScreenActivity.intent(this,ScreenActivity.CAPTURE);
        if(Build.VERSION.SDK_INT>=34)startActivityAndCollapse(PendingIntent.getActivity(this,17,i,
            PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT));
        else startActivityAndCollapse(i);
    }
}
